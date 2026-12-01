import type { Metadata } from "next";
import { requireAdmin } from "@/lib/session";
import { CariDuzenle } from "./CariDuzenle";

export const metadata: Metadata = { title: "Cari Düzenle" };

/** Doktor düzeltme; bir bayiyi açarsa `/dealers/[id]/edit`'e yönlenir (KARARLAR §5.25 (e), X-8-14). */
export default async function EditCariPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  return <CariDuzenle yol="/doctors" id={id} />;
}
