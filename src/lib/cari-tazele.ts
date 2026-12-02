import { revalidatePath } from "next/cache";

/**
 * Cari ekranlarının tazelenmesi (KARARLAR §5.25 (a)): Doktorlar ve Bayiler iki ayrı yoldur; cariye dokunan action
 * ikisini de tazeler. `id` verilirse carinin iki detay yolu da (sınıfı bilinmese de doğru yol tazelenir).
 */
export function cariEkranlariniTazele(id?: string): void {
  for (const yol of ["/doctors", "/dealers"]) {
    revalidatePath(yol);
    if (id) revalidatePath(`${yol}/${id}`);
  }
}
