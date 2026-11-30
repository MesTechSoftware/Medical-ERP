import { notFound } from "next/navigation";
import { modulAcikMi } from "@/lib/modul";
import { requireSession } from "@/lib/session";

/**
 * Kongre sayfa ve action'larının ilk satırı (KARARLAR §5.24 (m), K-6 §(9)): modül kapalıysa bulunamadı — action
 * fail-closed, hiçbir şey yazmaz; `YONETICI` ve `OPERASYON` dışındaki rol için de bulunamadı (varlık ima edilmez,
 * X-3 §(8)). Menü yalnız görünümdür; yetki buradadır.
 */
export async function kongreOturumu() {
  if (!modulAcikMi("congress")) notFound();
  const session = await requireSession();
  if (session.user.role !== "YONETICI" && session.user.role !== "OPERASYON") notFound();
  return session;
}
