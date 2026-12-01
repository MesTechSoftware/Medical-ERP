import type { Metadata } from "next";
import { requireAdmin } from "@/lib/session";
import { PageHeader, Card } from "@/components/ui";
import CariFormu from "../../doctors/CariFormu";
import { createCari } from "../../doctors/actions";
import { cariSecenekleri } from "../../doctors/secenekler";

/** Yönetici bayi carisi açar; sınıf rotadan gelir (KARARLAR §5.25 (c), X-8-15; D-2: OPERASYON cari açmaz). */
export const metadata: Metadata = { title: "Yeni Bayi" };

export default async function NewDealerPage() {
  await requireAdmin();
  const { saticilar, listeler } = await cariSecenekleri();
  return (
    <div>
      <PageHeader title="Yeni Bayi" description="Bayi carisi. Hesap sınıfı açıldıktan sonra değişmez." />
      <Card>
        <CariFormu action={createCari} sinif="BAYI" saticilar={saticilar} listeler={listeler} acilis iptalHref="/dealers" />
      </Card>
    </div>
  );
}
