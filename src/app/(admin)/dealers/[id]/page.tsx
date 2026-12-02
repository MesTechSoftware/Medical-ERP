import type { Metadata } from "next";
import { requireStaff } from "@/lib/session";
import { CariDetayi } from "../../doctors/[id]/CariDetayi";

export const metadata: Metadata = { title: "Bayi Detayı" };

/** Bayi detayı; bir doktoru açarsa `/doctors/[id]`'ye yönlenir (KARARLAR §5.25 (e), X-8-14). */
export default async function DealerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireStaff();
  const { id } = await params;
  return <CariDetayi yol="/dealers" id={id} session={session} />;
}
