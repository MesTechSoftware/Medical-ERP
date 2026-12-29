"use server";

import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { cariEkranlariniTazele } from "@/lib/cari-tazele";
import { prisma } from "@/lib/db";
import { requireAdmin, requireStaff } from "@/lib/session";
import { amountSchema } from "@/lib/validation";
import { AUDIT_ACTIONS, createAuditLog } from "@/lib/audit";
import { modulAcikMi } from "@/lib/modul";
import { simdi } from "@/lib/zaman";
import { IsHatasi } from "@/lib/hata";
import { type Bildirim, type IslemSonucu, basarili, engel, gerekceEngeli, sonucOlustur } from "@/lib/sonuc";
import { nakitTevsikUyarisi } from "@/lib/tevsik";
import { vadesiGecmisUyarisi } from "@/lib/doctor-cari";
import { tersKayitYaz } from "@/lib/cari-hareket";
import { tahsilatYaz } from "@/lib/tahsilat";

/**
 * 🔴 Tahsilat kaydı — sistemin MERKEZÎ olayı (RULE-12).
 *
 * Tahsilat kaydı yazılır; doktor bakiyesi hareketlerden HESAPLANIR (ayrı
 * kolon yok — RULE-08). Tahsilat hiçbir siparişle eşleştirilmez: FIFO mahsup
 * C3'te söküldü (GÇ-3, X-6), kongre kazanımı C2'de (GÇ-4).
 *
 * Ödeme yöntemi tanım tablosudur; komisyon oranı kayda kopyalanır ve donar (A-11).
 * Cari hareket (`TAHSILAT`) aynı transaction'da yazılır (X-11 §(5)) — tahsilat belge akışıyla
 * 1B madde 7'de (A-11, FAZ1 R-11); o zamana kadar yazılmaz. Numara ve kayıt aynı
 * transaction'dadır (X-2, 1B madde 2).
 */
export async function recordCollection(
  _prev: unknown,
  formData: FormData
): Promise<IslemSonucu> {
  if (!modulAcikMi("receivables")) notFound();
  const session = await requireStaff();

  const doctorId = (formData.get("doctorId") as string)?.trim();
  const paymentMethodId = (formData.get("paymentMethodId") as string)?.trim();
  const tutar = amountSchema.safeParse(formData.get("amount") ?? "");
  if (!doctorId) return engel("ALAN_ZORUNLU", {}, "doctorId");
  if (!tutar.success) return engel("GECERSIZ_TUTAR", {}, "amount");
  if (!paymentMethodId) return engel("ALAN_ZORUNLU", {}, "paymentMethodId");
  const amount = tutar.data;
  // A-11-4: ödeme tarihi geçersizse 500 yerine iş hatası; boşsa şimdi.
  const paidAtHam = String(formData.get("paidAt") ?? "").trim();
  const odemeAni = paidAtHam ? new Date(paidAtHam) : simdi();
  if (Number.isNaN(odemeAni.getTime())) return engel("GECERSIZ_TARIH", {}, "paidAt");

  let uyarilar: Bildirim[];
  try {
    uyarilar = await prisma.$transaction(async (tx) => {
      // Numara, kayıt, cari hareket ve denetim kaydı tek yazım yolundan (lib/tahsilat.ts).
      const payment = await tahsilatYaz(tx, {
        doktorId: doctorId,
        odemeYontemiId: paymentMethodId,
        tutar: amount,
        odemeAni,
        referansNo: ((formData.get("referenceNo") as string) || "").trim() || null,
        not: ((formData.get("note") as string) || "").trim() || null,
        yapanId: session.user.id,
      });
      // A-15: nakit tevsik uyarısı BILGI'dir — kayıt tamamlanır, uyarı sonuçla döner.
      const tevsik = await nakitTevsikUyarisi(tx, { doctorId, an: payment.paidAt, yon: payment.direction });
      // X-6 §(6): tahsilat ekranında vadesi geçmiş hareketin varlığı (BILGI). Bütün uyarılar döner (X-4 §(7)).
      const vade = await vadesiGecmisUyarisi(doctorId, { db: tx });
      return [tevsik, vade].filter((b): b is Bildirim => b !== null);
    });
  } catch (e) {
    // Yalnız iş hatası sonuca döner; teknik hata hata sınırına düşer (X-3 §(4), X-4 §(2)).
    if (e instanceof IsHatasi) return e.sonuc;
    throw e;
  }

  revalidatePath("/collections");
  cariEkranlariniTazele();

  return sonucOlustur(uyarilar);
}

/**
 * FR-29: Tahsilat iptali. Tahsilat `IPTAL` işaretlenir ve cari hareketi `TERS_KAYIT` ile çevrilir
 * (X-11 §(5), §0.2): hareket silinmez, bakiye ters hareketle geri döner. İşaret koşullu yazılır —
 * eşzamanlı iki iptalden yalnız biri ters kayıt yazar. 1B-7b öncesi kaydedilmiş, cari hareketi
 * olmayan tahsilatta çevrilecek satır yoktur. Gerekçe zorunludur (X-18-5, A-11-3).
 */
export async function cancelCollection(
  _prev: unknown,
  formData: FormData
): Promise<IslemSonucu> {
  if (!modulAcikMi("receivables")) notFound();
  const session = await requireStaff();
  const paymentId = (formData.get("paymentId") as string)?.trim();
  const reason = ((formData.get("reason") as string) || "").trim();
  if (!paymentId) return engel("TAHSILAT_BULUNAMADI");
  // X-18-5: tahsilat iptali gerekçe isteyen akıştır; gerekçe kaydın `cancelReason` alanına yazılır.
  const gerekceSonucu = gerekceEngeli(reason, "reason");
  if (gerekceSonucu) return gerekceSonucu;

  const before = await prisma.doctorPayment.findUnique({
    where: { id: paymentId },
  });
  if (!before) return engel("TAHSILAT_BULUNAMADI");
  if (before.status === "IPTAL") return engel("TAHSILAT_ZATEN_IPTAL");

  // Prim düzeltmesi (FR-35) C4'te söküldü — dönem kilidi yok (X-1 §(6)).
  const iptalEdildi = await prisma.$transaction(async (tx) => {
    const res = await tx.doctorPayment.updateMany({
      where: { id: paymentId, status: "AKTIF" },
      data: {
        status: "IPTAL",
        cancelledAt: simdi(),
        cancelledBy: session.user.id,
        cancelReason: reason,
      },
    });
    if (res.count === 0) return false;
    const hareket = await tx.ledgerEntry.findFirst({
      where: { paymentId, type: "TAHSILAT" },
      select: { id: true },
    });
    if (hareket) await tersKayitYaz(tx, hareket.id, session.user.id);
    await createAuditLog(
      {
        actorId: session.user.id,
        action: AUDIT_ACTIONS.COLLECTION_CANCEL,
        entityType: "DoctorPayment",
        entityId: paymentId,
        before,
        after: { status: "IPTAL" },
        gerekce: reason,
      },
      tx
    );
    return true;
  });
  if (!iptalEdildi) return engel("TAHSILAT_ZATEN_IPTAL");

  revalidatePath("/collections");
  cariEkranlariniTazele();
  return basarili();
}

/**
 * FR-22 / X-15 §(1): vade tarihi değiştirme. Vade CARİ HAREKETTEDİR (X-11 §(4));
 * yalnız `YONETICI`, gerekçe zorunlu, her değişiklik ize ve audit'e yazılır.
 * Vadede sistem sınırı YOKTUR (KARARLAR §2 madde 16).
 */
export async function changeDueDate(
  _prev: unknown,
  formData: FormData
): Promise<IslemSonucu> {
  if (!modulAcikMi("receivables")) notFound();
  const session = await requireAdmin();

  const ledgerEntryId = (formData.get("ledgerEntryId") as string)?.trim();
  const raw = (formData.get("newDueDate") as string)?.trim();
  const reason = ((formData.get("reason") as string) || "").trim();
  if (!ledgerEntryId) return engel("CARI_HAREKET_BULUNAMADI");
  if (!raw) return engel("ALAN_ZORUNLU", {}, "newDueDate");
  const gerekceSonucu = gerekceEngeli(reason, "reason");
  if (gerekceSonucu) return gerekceSonucu;

  // `date` kolonu: "YYYY-MM-DD" UTC gece yarısı olarak okunur, dilim taşımaz (E-1 §(1)).
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return engel("GECERSIZ_TARIH", {}, "newDueDate");
  const newDueDate = new Date(`${raw}T00:00:00Z`);
  if (Number.isNaN(newDueDate.getTime())) return engel("GECERSIZ_TARIH", {}, "newDueDate");

  const entry = await prisma.ledgerEntry.findUnique({ where: { id: ledgerEntryId } });
  if (!entry) return engel("CARI_HAREKET_BULUNAMADI");
  if (entry.direction !== "BORC") return engel("VADE_YALNIZ_BORC");

  const oldDueDate = entry.dueDate;
  await prisma.$transaction(async (tx) => {
    await tx.ledgerEntry.update({ where: { id: ledgerEntryId }, data: { dueDate: newDueDate } });
    await tx.dueDateChange.create({
      data: {
        ledgerEntryId,
        oldDueDate,
        newDueDate,
        changedBy: session.user.id,
        reason,
      },
    });
    // RULE-13: vade değişikliği istisnasız audit'e yazılır.
    await createAuditLog(
      {
        actorId: session.user.id,
        action: AUDIT_ACTIONS.DUE_DATE_CHANGE,
        entityType: "LedgerEntry",
        entityId: ledgerEntryId,
        before: { dueDate: oldDueDate },
        after: { dueDate: newDueDate },
        gerekce: reason,
      },
      tx
    );
  });

  cariEkranlariniTazele();
  return basarili();
}
