import { ilk, kimlik, secenek, type Parametreler } from "@/lib/liste/parametreler";

/**
 * Kongreler ekranının süzgeci (KARARLAR §5.24, §5.25; spec 2026-11-30 §2.4); adres çubuğunda durur, geçersiz değer
 * yok sayılır. İki görünüm: kongreler (varsayılan) ve doktor bazlı (`?gorunum=doktor`). Doktor bazlı görünümün yılı
 * boşsa "bu yıl"dır (sayfa çözer). Eski `?bildirim=eksik` adresi yok sayılır (§5.25 (l)). Saf modül.
 */

export type KongreGorunumu = "etkinlik" | "doktor";
export type KongreSuzgeci = {
  gorunum: KongreGorunumu;
  /** Kongre başlangıç yılı. */
  yil: number | null;
  yurt: "ici" | "disi" | null;
};

export const BOS_SUZGEC: KongreSuzgeci = { gorunum: "etkinlik", yil: null, yurt: null };

export type { Parametreler };

export function suzgecCoz(p: Parametreler): { suzgec: KongreSuzgeci; doktor: string | null } {
  const y = ilk(p, "yil");
  const yil = y !== null && /^\d{4}$/.test(y) ? parseInt(y, 10) : null;
  const gorunum = ilk(p, "gorunum") === "doktor" ? "doktor" : "etkinlik";
  return {
    suzgec: {
      gorunum,
      yil: yil !== null && yil >= 2000 && yil <= 2100 ? yil : null,
      // Yurt içi/dışı süzgeci kongre görünümünündür.
      yurt: gorunum === "etkinlik" ? secenek(ilk(p, "yurt"), ["ici", "disi"] as const) : null,
    },
    doktor: kimlik(ilk(p, "doktor")),
  };
}

export function kongreAdresi(s: KongreSuzgeci, ek: { page?: number; per?: number } = {}): string {
  const p = new URLSearchParams();
  if (s.gorunum === "doktor") p.set("gorunum", "doktor");
  if (s.yil !== null) p.set("yil", String(s.yil));
  if (s.yurt) p.set("yurt", s.yurt);
  if (ek.page !== undefined && ek.page > 1) p.set("page", String(ek.page));
  if (ek.per !== undefined) p.set("per", String(ek.per));
  const q = p.toString();
  return q ? `/congress?${q}` : "/congress";
}

export function etkinSuzgecler(s: KongreSuzgeci): { anahtar: string; etiket: string; kaldirAdresi: string }[] {
  const liste: { anahtar: string; etiket: string; kaldirAdresi: string }[] = [];
  if (s.yil !== null && s.gorunum === "etkinlik") liste.push({ anahtar: "yil", etiket: `Yıl: ${s.yil}`, kaldirAdresi: kongreAdresi({ ...s, yil: null }) });
  if (s.yurt) liste.push({ anahtar: "yurt", etiket: s.yurt === "disi" ? "Yurt dışı" : "Yurt içi", kaldirAdresi: kongreAdresi({ ...s, yurt: null }) });
  return liste;
}

export function bosDurum(s: KongreSuzgeci): "hic-kayit" | "suzgecli" {
  return s.yil !== null || s.yurt ? "suzgecli" : "hic-kayit";
}
