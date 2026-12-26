import { beforeEach, describe, expect, it } from "vitest";

import { prisma } from "@/lib/db";
import { hesaplaKullanilabilirStok } from "@/lib/kullanilabilir-stok";
import { siparisFormuUrunleri } from "@/lib/siparis-giris";
import { referansVeri, yeniDoktorVerisi } from "../../test/integration/referans";

// Kullanılabilir stok (B-4-13, KARARLAR §(9) 13. madde): depo stoğu − açık onaylı siparişlerin kalanı.

let ref: Awaited<ReturnType<typeof referansVeri>>;
let urunId: string;
let doktorId: string;
let no = 0;

beforeEach(async () => {
  ref = await referansVeri();
  const u = await prisma.product.create({ data: { name: "Stent", code: "MED-001", taxRateId: ref.kdv20.id } });
  urunId = u.id;
  await prisma.priceListItem.create({ data: { priceListId: ref.liste.id, productId: urunId, listPrice: "100" } });
  doktorId = (await prisma.doctor.create({ data: yeniDoktorVerisi("Dr. Ayşe Kaya") })).id;
  await prisma.stockMovement.create({ data: { productId: urunId, locationId: ref.depo.id, type: "GIRIS", quantity: 10 } });
});

async function siparis(
  adet: number,
  veri: { status?: "BEKLIYOR" | "HAZIRLANIYOR" | "TESLIM_EDILDI" | "IPTAL" | "KARGOLANDI"; stage?: "TEKLIF"; kapatilan?: number; sevk?: number } = {}
) {
  const o = await prisma.order.create({
    data: {
      documentNo: `SIP-K${++no}`,
      doctorId: doktorId,
      stage: veri.stage ?? "ONAYLI",
      status: veri.status ?? "BEKLIYOR",
      paymentTermDays: 30,
      items: {
        create: { productId: urunId, quantity: adet, closedQuantity: veri.kapatilan ?? 0, listPrice: "100", unitPrice: "100", vatRate: "20" },
      },
    },
    include: { items: true },
  });
  if (veri.sevk) {
    await prisma.shipment.create({
      data: { documentNo: `SVK-K${no}`, orderId: o.id, items: { create: { orderItemId: o.items[0].id, quantity: veri.sevk } } },
    });
  }
  return o;
}

const oku = async () => (await hesaplaKullanilabilirStok([urunId])).get(urunId);

describe("kullanılabilir stok (B-4-13)", () => {
  it("açık sipariş yoksa depo stoğudur", async () => {
    expect(await oku()).toEqual({ stok: 10, kullanilabilir: 10 });
  });

  it("bekleyen ve hazırlanan siparişin kalanı düşer (sipariş − sevk − kapatılan)", async () => {
    await siparis(3);
    await siparis(5, { status: "HAZIRLANIYOR", sevk: 1, kapatilan: 1 }); // kalan 3
    expect((await oku())!.kullanilabilir).toBe(4);
  });

  it("teklif, iptal, teslim ve kargolanmış sipariş girmez; konsinye stoğu katılmaz", async () => {
    await siparis(3, { stage: "TEKLIF" });
    await siparis(3, { status: "IPTAL" });
    await siparis(3, { status: "TESLIM_EDILDI" });
    await siparis(3, { status: "KARGOLANDI" });
    const konsinye = await prisma.stockLocation.create({ data: { code: "KNS-T", name: "Konsinye", type: "KONSINYE", doctorId: doktorId } });
    await prisma.stockMovement.create({ data: { productId: urunId, locationId: konsinye.id, type: "GIRIS", quantity: 50 } });
    expect(await oku()).toEqual({ stok: 10, kullanilabilir: 10 });
  });

  it("onay bekleyen ONAYLI sipariş girer; sonuç eksiye düşebilir ve sıfıra yuvarlanmaz", async () => {
    const o = await siparis(13);
    const kisi = await prisma.user.create({ data: { name: "S", email: "s@medikal.local", passwordHash: "t", role: "SATICI" } });
    await prisma.approvalBlock.create({
      data: { documentType: "SIP", documentId: o.id, ruleCode: "BEDELSIZ_ONAYI", openedById: kisi.id, openReason: "x" },
    });
    expect((await oku())!.kullanilabilir).toBe(-3);
  });

  it("sipariş formu seçeneği aynı değeri taşır", async () => {
    await siparis(4);
    const [u] = await siparisFormuUrunleri();
    expect([u.stock, u.available]).toEqual([10, 6]);
  });
});
