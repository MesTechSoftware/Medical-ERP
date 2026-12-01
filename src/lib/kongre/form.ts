import type Decimal from "decimal.js";
import { paraOku } from "@/lib/money";
import { gerekceHatasi, sert, type Bildirim } from "@/lib/sonuc";
import { gunCoz } from "@/lib/kongre/kural";

/**
 * Kongre formlarının ayrıştırması (saf; KARARLAR §5.24). Bütün alan hataları birlikte döner (X-4 §(7)); iş kuralı
 * (sınıf, sınırlar, kontenjan) `kongre.ts`'tedir.
 */

export type EtkinlikVerisi = {
  name: string;
  startDate: Date;
  endDate: Date;
  location: string;
  isAbroad: boolean;
  specialty: string | null;
  quota: number | null;
  notificationDate: Date | null;
  notificationRef: string | null;
};

const metin = (fd: FormData, ad: string) => String(fd.get(ad) ?? "").trim();
const bosNull = (m: string) => (m === "" ? null : m);

export function etkinlikFormu(fd: FormData): { veri: EtkinlikVerisi | null; hatalar: Bildirim[] } {
  const hatalar: Bildirim[] = [];
  const name = metin(fd, "name");
  const location = metin(fd, "location");
  if (!name) hatalar.push(sert("ALAN_ZORUNLU", {}, "name"));
  if (!location) hatalar.push(sert("ALAN_ZORUNLU", {}, "location"));

  const gun = (ad: string, zorunlu: boolean): Date | null => {
    const m = metin(fd, ad);
    if (m === "") {
      if (zorunlu) hatalar.push(sert("ALAN_ZORUNLU", {}, ad));
      return null;
    }
    const d = gunCoz(m);
    if (d === null) hatalar.push(sert("GECERSIZ_TARIH", {}, ad));
    return d;
  };
  const startDate = gun("startDate", true);
  const endDate = gun("endDate", true);
  if (startDate && endDate && endDate < startDate) hatalar.push(sert("TARIH_ARALIGI_TERS", {}, "endDate"));
  const notificationDate = gun("notificationDate", false);

  const yer = metin(fd, "isAbroad");
  if (yer !== "1" && yer !== "0") hatalar.push(sert("ALAN_ZORUNLU", {}, "isAbroad"));

  const kontenjan = metin(fd, "quota");
  let quota: number | null = null;
  if (kontenjan !== "") {
    quota = /^\d{1,6}$/.test(kontenjan) ? parseInt(kontenjan, 10) : null;
    if (quota === null || quota <= 0) hatalar.push(sert("GECERSIZ_MIKTAR", {}, "quota"));
  }

  if (hatalar.length > 0 || !startDate || !endDate) return { veri: null, hatalar };
  return {
    veri: {
      name,
      startDate,
      endDate,
      location,
      isAbroad: yer === "1",
      specialty: bosNull(metin(fd, "specialty")),
      quota,
      notificationDate,
      notificationRef: bosNull(metin(fd, "notificationRef")),
    },
    hatalar,
  };
}

export type KatilimVerisi = {
  doctorId: string;
  registrationFee: Decimal;
  accommodationFee: Decimal;
  transportFee: Decimal;
  reason: string;
  specialtyDeclared: boolean;
  /** Sınır aşımı gerekçesi — onay diyaloğunun `gerekce` alanı (yalnız YONETICI; §5.24 (j)). */
  asimGerekcesi: string;
};

const MASRAFLAR = ["registrationFee", "accommodationFee", "transportFee"] as const;

export function katilimFormu(fd: FormData): { veri: KatilimVerisi | null; hatalar: Bildirim[] } {
  const hatalar: Bildirim[] = [];
  const doctorId = metin(fd, "doctorId");
  if (!doctorId) hatalar.push(sert("ALAN_ZORUNLU", {}, "doctorId"));
  const tutarlar = MASRAFLAR.map((ad) => {
    const m = metin(fd, ad);
    // Boş kalem sıfırdır; para kolonları DECIMAL(18,2): en çok 16 tam basamak, iki ondalık.
    const d = paraOku(m === "" ? "0" : m);
    if (d === null || d.decimalPlaces() > 2 || d.precision(true) - d.decimalPlaces() > 16) {
      hatalar.push(sert("GECERSIZ_TUTAR", {}, ad));
      return null;
    }
    return d;
  });
  const reason = metin(fd, "reason");
  const g = gerekceHatasi(reason, "reason");
  if (g) hatalar.push(g);
  const asimGerekcesi = metin(fd, "gerekce");
  const a = asimGerekcesi === "" ? null : gerekceHatasi(asimGerekcesi, "gerekce");
  if (a) hatalar.push(a);
  const specialtyDeclared = fd.get("specialtyDeclared") === "on";
  if (!specialtyDeclared) hatalar.push(sert("KONGRE_UZMANLIK_BEYANI", {}, "specialtyDeclared"));

  const [registrationFee, accommodationFee, transportFee] = tutarlar;
  if (hatalar.length > 0 || !registrationFee || !accommodationFee || !transportFee) return { veri: null, hatalar };
  return { veri: { doctorId, registrationFee, accommodationFee, transportFee, reason, specialtyDeclared, asimGerekcesi }, hatalar };
}
