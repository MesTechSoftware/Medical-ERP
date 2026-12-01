import type { Metadata } from "next";
import { requireStaff } from "@/lib/session";
import { CariDetayi } from "./CariDetayi";

export const metadata: Metadata = { title: "Cari Detayı" };

/** Doktor detayı; bir bayiyi açarsa `/dealers/[id]`'ye yönlenir (KARARLAR §5.25 (e), X-8-14). */
export default async function DoctorDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireStaff();
  const { id } = await params;
  return <CariDetayi yol="/doctors" id={id} session={session} />;
}
