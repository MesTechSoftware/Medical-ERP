import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { CARI_SAYFALARI, cariYolu, type CariYolu } from "@/lib/doktor-listesi/suzgec";
import { modulAcikMi } from "@/lib/modul";
import { formatPhone } from "@/lib/phone";
import { formatla } from "@/lib/money";
import { PageHeader, Card } from "@/components/ui";
import CariFormu from "../../CariFormu";
import { updateCari } from "../../actions";
import { cariSecenekleri } from "../../secenekler";

/**
 * Cari düzeltme (X-16 §(9)): aynı alanlar, aynı doğrulama, aynı log. Sahip devirle değişir. `/doctors/[id]/edit` ve
 * `/dealers/[id]/edit` bu gövdeyi çizer; öbür sınıfın carisi kendi ekranına yönlenir (KARARLAR §5.25 (e)). Rol guard'ı
 * sayfadadır.
 */
export async function CariDuzenle({ yol, id }: { yol: CariYolu; id: string }) {
  const c = await prisma.doctor.findUnique({ where: { id } });
  if (!c) notFound();
  if (c.accountClass !== CARI_SAYFALARI[yol].sinif) redirect(`${cariYolu(id, c.accountClass)}/edit`);
  const { saticilar, listeler } = await cariSecenekleri();
  const m = (v: string | null) => v ?? undefined;
  return (
    <div>
      <PageHeader title={`${c.fullName} — Düzenle`} description={c.accountClass === "BAYI" ? "Bayi" : "Doktor"} />
      <Card>
        <CariFormu
          action={updateCari.bind(null, id)}
          acilis={false}
          sinif={c.accountClass}
          saticilar={saticilar}
          listeler={listeler}
          iptalHref={cariYolu(id, c.accountClass)}
          degerler={{
            fullName: c.fullName,
            title: m(c.title),
            specialty: m(c.specialty),
            clinic: m(c.clinic),
            region: m(c.region),
            city: m(c.city),
            email: m(c.email),
            phone: formatPhone(c.phoneNormalized),
            priceListId: m(c.priceListId),
            paymentTermDays: c.paymentTermDays?.toString(),
            creditLimit: c.creditLimit && modulAcikMi("receivables") ? formatla(c.creditLimit, "ham") : undefined,
            partyType: c.partyType,
            taxId: m(c.taxId),
            invoiceTitle: m(c.invoiceTitle),
            taxOffice: m(c.taxOffice),
            invoiceAddress: m(c.invoiceAddress),
            invoiceDistrict: m(c.invoiceDistrict),
            invoiceCity: m(c.invoiceCity),
            accountingCode: m(c.accountingCode),
          }}
        />
      </Card>
    </div>
  );
}
