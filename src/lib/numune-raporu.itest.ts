import { beforeEach, describe, expect, it } from "vitest";

import { prisma } from "@/lib/db";
import { numuneRaporu, numuneRaporuSecenekleri } from "@/lib/numune-raporu";
import { degistirDoktorSahibi } from "@/lib/sahiplik";
import { referansVeri, yeniDoktorVerisi } from "../../test/integration/referans";

// Numune raporu (A-2-4).

const EKIM = { baslangic: new Date("2026-09-30T21:00:00Z"), bitis: new Date("2026-10-31T21:00:00Z") };
const KASIM = { baslangic: EKIM.bitis, bitis: new Date("2026-11-30T21:00:00Z") };
const HEPSI = { doktorId: null, urunId: null, saticiId: null };

async function seed() {
  const ref = await referansVeri();
  const kisi = (ad: string, role: "SATICI" | "YONETICI" | "OPERASYON") =>
    prisma.user.create({ data: { name: ad, email: `${ad}@medikal.local`, passwordHash: "t", role } });
  const ali = await kisi("Ali", "SATICI");
  const veli = await kisi("Veli", "SATICI");
  const yonetici = await kisi("Yon", "YONETICI");
  const doktor = async (ad: string, saticiId: string) => {
    const d = await prisma.doctor.create({ data: yeniDoktorVerisi(ad) });
    await prisma.$transaction((tx) => degistirDoktorSahibi([d.id], saticiId, { metin: "t", yapanId: saticiId }, tx));
    return d;
  };
  const d1 = await doktor("Dr. A", ali.id);
  const d2 = await doktor("Dr. B", veli.id);
  const urun = await prisma.product.create({ data: { name: "Stent", code: "S", taxRateId: ref.kdv20.id } });
  return { ref, ali, veli, yonetici, d1, d2, urun };
}

let s: Awaited<ReturnType<typeof seed>>;
let no = 0;
beforeEach(async () => {
  s = await seed();
});

async function siparisSevk(
  doktorId: string,
  saticiId: string,
  adet: number,
  sevkAni: string,
  veri: { bedelli?: boolean; status?: "IPTAL"; iade?: { adet: number; an: string } } = {}
) {
  const n = ++no;
  const o = await prisma.order.create({
    data: {
      documentNo: `SIP-R${n}`,
      doctorId: doktorId,
      sellerId: saticiId,
      stage: "ONAYLI",
      status: veri.status ?? "KARGOLANDI",
      paymentTermDays: 30,
      items: {
        create: {
          productId: s.urun.id,
          quantity: adet,
          listPrice: "100",
          unitPrice: veri.bedelli ? "100" : "0",
          vatRate: "20",
          isFree: !veri.bedelli,
          freeReason: veri.bedelli ? null : "NUMUNE",
        },
      },
    },
    include: { items: true },
  });
  await prisma.shipment.create({
    data: { documentNo: `SVK-R${n}`, orderId: o.id, shippedAt: new Date(sevkAni), items: { create: { orderItemId: o.items[0].id, quantity: adet } } },
  });
  if (veri.iade) {
    await prisma.returnNote.create({
      data: {
        documentNo: `IAD-R${n}`,
        doctorId: doktorId,
        locationId: s.ref.depo.id,
        reason: "t",
        createdById: s.yonetici.id,
        createdAt: new Date(veri.iade.an),
        items: { create: { orderItemId: o.items[0].id, quantity: veri.iade.adet, vatRate: "20" } },
      },
    });
  }
}

const yon = () => ({ id: s.yonetici.id, role: "YONETICI" as const });
const ozet = (r: Awaited<ReturnType<typeof numuneRaporu>>) => r.map((x) => [x.doktorAdi, x.saticiAdi, x.sevk, x.iade, x.net]);

describe("numune raporu (A-2-4)", () => {
  it("sevk ve iade adedini doktor × ürün × satıcı başına verir; bedelli ve iptal satır girmez", async () => {
    await siparisSevk(s.d1.id, s.ali.id, 3, "2026-10-05T10:00:00Z", { iade: { adet: 1, an: "2026-10-20T10:00:00Z" } });
    await siparisSevk(s.d1.id, s.ali.id, 2, "2026-10-06T10:00:00Z");
    await siparisSevk(s.d2.id, s.veli.id, 4, "2026-10-07T10:00:00Z", { bedelli: true });
    await siparisSevk(s.d2.id, s.veli.id, 4, "2026-10-08T10:00:00Z", { status: "IPTAL" });
    expect(ozet(await numuneRaporu(yon(), EKIM, HEPSI))).toEqual([["Dr. A", "Ali", 5, 1, 4]]);
  });

  it("iade kendi tarihinin döneminde düşer; net eksi olabilir", async () => {
    await siparisSevk(s.d1.id, s.ali.id, 3, "2026-10-05T10:00:00Z", { iade: { adet: 2, an: "2026-11-02T10:00:00Z" } });
    expect(ozet(await numuneRaporu(yon(), EKIM, HEPSI))).toEqual([["Dr. A", "Ali", 3, 0, 3]]);
    expect(ozet(await numuneRaporu(yon(), KASIM, HEPSI))).toEqual([["Dr. A", "Ali", 0, 2, -2]]);
  });

  it("dönem sınırı İstanbul gününe göredir", async () => {
    await siparisSevk(s.d1.id, s.ali.id, 1, "2026-09-30T20:59:59Z"); // 30 Eylül 23:59 İstanbul
    await siparisSevk(s.d1.id, s.ali.id, 2, "2026-09-30T21:00:00Z"); // 1 Ekim 00:00 İstanbul
    expect((await numuneRaporu(yon(), EKIM, HEPSI))[0].sevk).toBe(2);
  });

  it("süzgeçler: doktor, ürün, satıcı", async () => {
    await siparisSevk(s.d1.id, s.ali.id, 1, "2026-10-05T10:00:00Z");
    await siparisSevk(s.d2.id, s.veli.id, 2, "2026-10-05T10:00:00Z");
    expect((await numuneRaporu(yon(), EKIM, { ...HEPSI, doktorId: s.d2.id })).map((r) => r.sevk)).toEqual([2]);
    expect((await numuneRaporu(yon(), EKIM, { ...HEPSI, saticiId: s.ali.id })).map((r) => r.sevk)).toEqual([1]);
    expect(await numuneRaporu(yon(), EKIM, { ...HEPSI, urunId: "yok" })).toEqual([]);
  });

  it("satıcı yalnız kendi siparişlerinin numunesini görür; başkasının doktorunu süzgeçle de göremez", async () => {
    await siparisSevk(s.d1.id, s.ali.id, 1, "2026-10-05T10:00:00Z");
    await siparisSevk(s.d2.id, s.veli.id, 2, "2026-10-05T10:00:00Z");
    const ali = { id: s.ali.id, role: "SATICI" as const };
    expect(ozet(await numuneRaporu(ali, EKIM, HEPSI))).toEqual([["Dr. A", "Ali", 1, 0, 1]]);
    expect(await numuneRaporu(ali, EKIM, { ...HEPSI, doktorId: s.d2.id })).toEqual([]);
    expect(ozet(await numuneRaporu(ali, EKIM, { ...HEPSI, saticiId: s.veli.id }))).toEqual([["Dr. A", "Ali", 1, 0, 1]]);
    expect((await numuneRaporuSecenekleri(ali)).doktorlar.map((d) => d.ad)).toEqual(["Dr. A"]);
  });

  it("devir geçmişi taşımaz: numune siparişin satıcısında kalır", async () => {
    await siparisSevk(s.d1.id, s.ali.id, 1, "2026-10-05T10:00:00Z");
    await prisma.$transaction((tx) => degistirDoktorSahibi([s.d1.id], s.veli.id, { metin: "devir", yapanId: s.yonetici.id }, tx));
    expect(await numuneRaporu({ id: s.ali.id, role: "SATICI" }, EKIM, HEPSI)).toHaveLength(1);
    expect(await numuneRaporu({ id: s.veli.id, role: "SATICI" }, EKIM, HEPSI)).toEqual([]);
  });

  it("OPERASYON raporu alamaz", async () => {
    await expect(numuneRaporu({ id: "x", role: "OPERASYON" }, EKIM, HEPSI)).rejects.toThrow();
  });
});
