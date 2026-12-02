import type { Metadata } from "next";
import { requireStaff } from "@/lib/session";
import type { Parametreler } from "@/lib/doktor-listesi/suzgec";
import { CariListesi } from "./CariListesi";

export const metadata: Metadata = { title: "Doktorlar" };

/** Doktorlar: yalnız `DOKTOR` carileri (KARARLAR §5.25 (a), X-8-11). FR-05: personel bütün doktorları görür. */
export default async function AdminDoctorsPage({ searchParams }: { searchParams: Promise<Parametreler> }) {
  const session = await requireStaff();
  return <CariListesi yol="/doctors" session={session} params={await searchParams} />;
}
