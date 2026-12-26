import { beforeEach, describe, expect, it } from "vitest";

import { prisma } from "@/lib/db";
import { degistirDoktorSahibi } from "@/lib/sahiplik";
import { siparisAc, type SiparisSatirlari } from "@/lib/siparis-giris";
import { ayAraligi, takvimAyi } from "@/lib/zaman";
import { referansVeri, yeniDoktorVerisi } from "../../test/integration/referans";

// Numune sınırı (A-2-3, KARARLAR A-2 eki 26.12.2026): siparişte ürün başına 2, doktor başına ayda 5.

async function seed() {
  const ref = await referansVeri();
  const kullanici = (ad: string, role: "SATICI" | "YONETICI") =>
    prisma.user.create({ data: { name: ad, email: `${ad}@medikal.local`, passwordHash: "test", role } });
  const satici = await kullanici("satici", "SATICI");
  const diger = await kullanici("diger", "SATICI");
  const yonetici = await kullanici("yonetici", "YONETICI");
  const doktor = await prisma.doctor.create({ data: yeniDoktorVerisi("Dr. Ayşe Kaya") });
  await prisma.$transaction((tx) => degistirDoktorSahibi([doktor.id], satici.id, { metin: "test", yapanId: satici.id }, tx));
  const urun = async (code: string) => {
    const u = await prisma.product.create({ data: { name: code, code, taxRateId: ref.kdv20.id } });
    await prisma.priceListItem.create({ data: { priceListId: ref.liste.id, productId: u.id, listPrice: "100" } });
    return u;
  };
  return { ref, satici, diger, yonetici, doktor, a: await urun("A"), b: await urun("B"), c: await urun("C") };
}

let s: Awaited<ReturnType<typeof seed>>;
beforeEach(async () => {
  s = await seed();
});

const numune = (productId: string, quantity: number) => ({ productId, quantity, bedelsiz: { sebep: "NUMUNE" as const } });

function ac(
  satirlar: SiparisSatirlari,
  secenek: { gerekce?: string; doktorId?: string; yapan?: { id: string; rol: "SATICI" | "YONETICI" } } = {}
) {
  return prisma.$transaction((tx) =>
    siparisAc(tx, {
      doktorId: secenek.doktorId ?? s.doktor.id,
      satirlar,
      gerekce: secenek.gerekce ?? null,
      yapan: secenek.yapan ?? { id: s.satici.id, rol: "SATICI" },
    })
  );
}

/** Onay gerektiyse ihlal parametreleri; onaysız kaydolduysa `null`. */
async function ihlal(islem: Promise<unknown>): Promise<Record<string, string | number>[] | null> {
  try {
    await islem;
    return null;
  } catch (e) {
    const bildirimler = (e as { sonuc?: { bildirimler: { kural_kodu: string; parametreler: Record<string, string | number> }[] } }).sonuc?.bildirimler;
    if (!bildirimler) throw e;
    expect(bildirimler.every((b) => b.kural_kodu === "BEDELSIZ_ONAYI")).toBe(true);
    return bildirimler.map((b) => b.parametreler);
  }
}

/** Geçmiş sipariş: numune satırı doğrudan yazılır. */
async function gecmis(adet: number, veri: { createdAt?: Date; status?: "IPTAL"; stage?: "TEKLIF"; kapatilan?: number } = {}) {
  await prisma.order.create({
    data: {
      documentNo: `SIP-G${Math.random()}`,
      doctorId: s.doktor.id,
      sellerId: s.satici.id,
      stage: veri.stage ?? "ONAYLI",
      status: veri.status ?? "BEKLIYOR",
      paymentTermDays: 30,
      ...(veri.createdAt ? { createdAt: veri.createdAt } : {}),
      items: {
        create: {
          productId: s.c.id,
          quantity: adet,
          closedQuantity: veri.kapatilan ?? 0,
          listPrice: "100",
          unitPrice: "0",
          vatRate: "20",
          isFree: true,
          freeReason: "NUMUNE",
        },
      },
    },
  });
}

describe("numune sınırı (A-2-3)", () => {
  it("siparişte ürün başına 2 onaysız geçer, 3 onay ister", async () => {
    expect(await ihlal(ac([numune(s.a.id, 2)]))).toBeNull();
    expect(await ihlal(ac([numune(s.b.id, 3)]))).toEqual([{ urun: "B", sebep: "NUMUNE", sinir: "siparis", adet: 3, azami: 2 }]);
    expect(await prisma.order.count()).toBe(1); // gerekçesiz hiçbir şey yazılmaz
    expect(await prisma.approvalBlock.count()).toBe(0);
  });

  it("aynı ürünü satırlara bölmek sınırı aşmaz sayılmaz", async () => {
    expect(await ihlal(ac([numune(s.a.id, 1), numune(s.a.id, 2)]))).toEqual([
      { urun: "A", sebep: "NUMUNE", sinir: "siparis", adet: 3, azami: 2 },
    ]);
  });

  it("ayda 5 onaysız geçer, 6 onay ister; bütün ürünler toplanır", async () => {
    await gecmis(2);
    expect(await ihlal(ac([numune(s.a.id, 2), numune(s.b.id, 1)]))).toBeNull(); // toplam 5
    expect(await ihlal(ac([numune(s.b.id, 1)]))).toEqual([{ sebep: "NUMUNE", sinir: "aylik", adet: 6, azami: 5 }]);
  });

  it("iptal, teklif, önceki ay ve kapatılan miktar sayılmaz", async () => {
    const { yil, ay } = takvimAyi();
    const oncekiAy = new Date(ayAraligi(yil, ay).baslangic.getTime() - 1000);
    await gecmis(5, { status: "IPTAL" });
    await gecmis(5, { stage: "TEKLIF" });
    await gecmis(5, { createdAt: oncekiAy });
    await gecmis(5, { kapatilan: 5 });
    expect(await ihlal(ac([numune(s.a.id, 2), numune(s.b.id, 2)]))).toBeNull();
    expect(await ihlal(ac([numune(s.a.id, 2)]))).toEqual([{ sebep: "NUMUNE", sinir: "aylik", adet: 6, azami: 5 }]);
  });

  it("onay bekleyen sipariş sayılır; satıcınınki bloklu kalır, yöneticininki aynı işlemde ONAY alır", async () => {
    await ac([numune(s.a.id, 3)], { gerekce: "Tanıtım" });
    expect((await prisma.approvalBlock.findFirstOrThrow()).decision).toBeNull();
    expect(await ihlal(ac([numune(s.b.id, 2), numune(s.c.id, 1)]))).toEqual([{ sebep: "NUMUNE", sinir: "aylik", adet: 6, azami: 5 }]);

    await ac([numune(s.b.id, 3)], { gerekce: "Tanıtım", yapan: { id: s.yonetici.id, rol: "YONETICI" } });
    expect(await prisma.approvalBlock.count({ where: { ruleCode: "BEDELSIZ_ONAYI", decision: "ONAY" } })).toBe(1);
  });

  it("bayiye de uygulanır", async () => {
    const bayi = await prisma.doctor.create({ data: { ...yeniDoktorVerisi("Bayi"), accountClass: "BAYI" } });
    const yapan = { id: s.yonetici.id, rol: "YONETICI" as const };
    expect(await ihlal(ac([numune(s.a.id, 3)], { doktorId: bayi.id, yapan }))).toHaveLength(1);
  });

  it("satıcı başkasının doktoruna numune yazamaz", async () => {
    await expect(ac([numune(s.a.id, 1)], { yapan: { id: s.diger.id, rol: "SATICI" } })).rejects.toThrow();
    expect(await prisma.order.count()).toBe(0);
  });

  it("eşzamanlı iki sipariş aylık sınırı birlikte onaysız aşamaz", async () => {
    await gecmis(2);
    const sonuclar = await Promise.all([
      ihlal(ac([numune(s.a.id, 2)])),
      ihlal(ac([numune(s.b.id, 2)])),
    ]);
    expect(sonuclar.filter((r) => r === null)).toHaveLength(1);
    expect(await prisma.order.count()).toBe(2); // geçmiş + onaysız geçen tek sipariş
  });
});
