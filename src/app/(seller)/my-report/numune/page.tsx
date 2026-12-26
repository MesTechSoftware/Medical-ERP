import type { Metadata } from "next";
import { NumuneRaporu } from "@/components/NumuneRaporu";
import type { Parametreler } from "@/lib/liste/parametreler";
import { requireSeller } from "@/lib/session";

export const metadata: Metadata = { title: "Numune Raporu" };

export default async function Page({ searchParams }: { searchParams: Promise<Parametreler> }) {
  const session = await requireSeller();
  return (
    <NumuneRaporu kullanici={session.user} params={await searchParams} yol="/my-report/numune" geri={{ adres: "/my-report", etiket: "Raporum'a dön" }} />
  );
}
