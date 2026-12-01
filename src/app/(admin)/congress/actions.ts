"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { benzersizIhlali } from "@/lib/hata";
import { kongreOturumu } from "@/lib/kongre/erisim";
import { etkinlikFormu, katilimFormu } from "@/lib/kongre/form";
import { etkinlikAc, etkinlikGuncelle, katilimEkle, katilimIptal } from "@/lib/kongre/kongre";
import { engel, gerekceEngeli, sonucOlustur, type IslemSonucu } from "@/lib/sonuc";

/**
 * Bilimsel toplantılar ekranının action'ları (KARARLAR §5.24). İş kuralı `lib/kongre/kongre.ts`'tedir; burada oturum,
 * form ve transaction vardır. Her action önce `kongreOturumu()`: modül kapalıysa ya da rol yetkisizse fail-closed.
 */

const aktor = (s: Awaited<ReturnType<typeof kongreOturumu>>) => ({ id: s.user.id, role: s.user.role });

export async function etkinlikAcAction(_prev: unknown, fd: FormData): Promise<IslemSonucu> {
  const s = await kongreOturumu();
  const { veri, hatalar } = etkinlikFormu(fd);
  if (!veri) return sonucOlustur(hatalar);
  const id = await prisma.$transaction((tx) => etkinlikAc(veri, aktor(s), tx));
  revalidatePath("/congress");
  redirect(`/congress/${id}`);
}

export async function etkinlikGuncelleAction(id: string, _prev: unknown, fd: FormData): Promise<IslemSonucu> {
  const s = await kongreOturumu();
  const { veri, hatalar } = etkinlikFormu(fd);
  if (!veri) return sonucOlustur(hatalar);
  // Sınır aşım gerekçesi — onay diyaloğunun `gerekce` alanı (yalnız YONETICI; §5.24 (j)).
  const asimGerekcesi = String(fd.get("gerekce") ?? "").trim();
  const gerekceHatasi = asimGerekcesi === "" ? null : gerekceEngeli(asimGerekcesi, "gerekce");
  if (gerekceHatasi) return gerekceHatasi;
  const sonuc = await prisma.$transaction((tx) => etkinlikGuncelle(id, veri, aktor(s), tx, asimGerekcesi));
  revalidatePath("/congress");
  revalidatePath(`/congress/${id}`);
  return sonuc;
}

export async function katilimEkleAction(congressId: string, _prev: unknown, fd: FormData): Promise<IslemSonucu> {
  const s = await kongreOturumu();
  const { veri, hatalar } = katilimFormu(fd);
  if (!veri) return sonucOlustur(hatalar);
  let sonuc: IslemSonucu;
  try {
    sonuc = await prisma.$transaction((tx) => katilimEkle(congressId, veri, aktor(s), tx));
  } catch (e) {
    // Eşzamanlı ikinci kayıt kısmi tekil indekse takılır (§5.24 (k)).
    if (benzersizIhlali(e)) return engel("KONGRE_AYNI_DOKTOR", {}, "doctorId");
    throw e;
  }
  revalidatePath("/congress");
  revalidatePath(`/congress/${congressId}`);
  return sonuc;
}

export async function katilimIptalAction(katilimId: string, congressId: string, _prev: unknown, fd: FormData): Promise<IslemSonucu> {
  const s = await kongreOturumu();
  const gerekce = String(fd.get("gerekce") ?? "").trim();
  const sonuc = await prisma.$transaction((tx) => katilimIptal(katilimId, congressId, gerekce, aktor(s), tx));
  revalidatePath("/congress");
  revalidatePath(`/congress/${congressId}`);
  return sonuc;
}
