import type { Metadata } from "next";
import { requireAdmin } from "@/lib/session";
import { CariDuzenle } from "../../../doctors/[id]/edit/CariDuzenle";

export const metadata: Metadata = { title: "Bayi Düzenle" };

/** Bayi düzeltme; bir doktoru açarsa `/doctors/[id]/edit`'e yönlenir (KARARLAR §5.25 (e), X-8-14). */
export default async function EditDealerPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  return <CariDuzenle yol="/dealers" id={id} />;
}
