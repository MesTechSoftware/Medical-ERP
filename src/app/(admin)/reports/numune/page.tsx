import type { Metadata } from "next";
import { NumuneRaporu } from "@/components/NumuneRaporu";
import type { Parametreler } from "@/lib/liste/parametreler";
import { requireAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "Numune Raporu" };

export default async function Page({ searchParams }: { searchParams: Promise<Parametreler> }) {
  const session = await requireAdmin();
  return (
    <NumuneRaporu kullanici={session.user} params={await searchParams} yol="/reports/numune" geri={{ adres: "/reports", etiket: "Raporlar'a dön" }} />
  );
}
