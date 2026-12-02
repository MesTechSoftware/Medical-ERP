import type { Metadata } from "next";
import { requireStaff } from "@/lib/session";
import type { Parametreler } from "@/lib/doktor-listesi/suzgec";
import { CariListesi } from "../doctors/CariListesi";

export const metadata: Metadata = { title: "Bayiler" };

/** Bayiler: yalnız `BAYI` carileri; bileşenler Doktorlar'la ortaktır (KARARLAR §5.25 (a), (d), X-8-12). */
export default async function AdminDealersPage({ searchParams }: { searchParams: Promise<Parametreler> }) {
  const session = await requireStaff();
  return <CariListesi yol="/dealers" session={session} params={await searchParams} />;
}
