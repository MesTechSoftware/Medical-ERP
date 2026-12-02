import type { Metadata } from "next";
import { requireAdmin } from "@/lib/session";
import { PageHeader, Card } from "@/components/ui";
import CariFormu from "../CariFormu";
import { createCari } from "../actions";
import { cariSecenekleri } from "../secenekler";

/** Yönetici doktor carisi açar; sınıf rotadan gelir (KARARLAR §5.25 (c), X-8-15; D-2: OPERASYON cari açmaz). */
export const metadata: Metadata = { title: "Yeni Doktor" };

export default async function NewDoctorPage() {
  await requireAdmin();
  const { saticilar, listeler } = await cariSecenekleri();
  return (
    <div>
      <PageHeader title="Yeni Doktor" description="Doktor carisi. Hesap sınıfı açıldıktan sonra değişmez." />
      <Card>
        <CariFormu action={createCari} sinif="DOKTOR" saticilar={saticilar} listeler={listeler} acilis iptalHref="/doctors" />
      </Card>
    </div>
  );
}
