import type { FaturaSablonu } from "@/lib/disa-aktarim";

/**
 * Sistem politikası — kurulum düzeyi config noktaları. TEK KAYNAK.
 *
 * "Belirlenir, açılmaz" (GÇ-11, §0.1.1): kullanıcıya ayar ekranı YOKTUR;
 * değer değişikliği kod değişikliğidir ve CI'dan geçer. Eski `settings.ts` +
 * `SystemSetting` tablosu C7'de söküldü (tablo CM'de şemadan çıkar).
 *
 * Anahtar adları normatiftir (ADR-001: Türkçe, ASCII, noktalı camelCase);
 * liste `FAZ1_UYGULAMA_KAPSAMI.md` §B.7'dir (25 anahtar). Değeri henüz belli
 * olmayanlar `null` — doldurulacağı an yanlarında yazılı.
 */
export const policy = {
  finance: {
    /** #1 — Yeni siparişlerde varsayılan vade (gün). Bugünkü kod değeri; devreye almada yazılı teyit (A-7). */
    odemeVadesiGunVarsayilan: 30,
    /** #2 — Vade farkı otomatik hesaplanmaz (A-7). */
    vadeFarkiOrani: null,
    /** #3 — 1B'de dolar (A-7). */
    vadeFarkiGunSayimBazi: null,
    /** #4 — Kredi limiti aşımı bloklamaz (A-12). */
    kredilimitiBloklar: false,
    /** #5 — Fatura bilgisi zorunlu değil (A-13). */
    faturaBilgisiZorunlu: false,
    /** #6 — TL, brüt (ör. "30000"); `null` = kapalı. Devreye almada müşavir teyidiyle dolar (A-15 §(3)). */
    nakitTevsikLimiti: null as string | null,
    /** #23 — Varsayılan prim oranı (%). Bugünkü değer; devreye almada yazılı teyit (X-14 §(1)). */
    primOraniVarsayilan: 5,
  },
  pricing: {
    /** #8 — Fiyat girişi KDV hariç; AÇILMAZ (Ü-3 §(3)). */
    fiyatGirisiKdvDahil: false,
    /** #9 — Seed'in açtığı listenin kodu (X-10). `CM`'de doldu: `cozumleBirimFiyat()` ilk sürümü okur. */
    varsayilanFiyatListesiKodu: "VARSAYILAN",
  },
  numune: {
    /** #24 — Bir siparişte bir üründen onaysız numune adedi (A-2 eki 26.12.2026). Aşan `BEDELSIZ_ONAYI` ister. */
    siparisteUrunSiniri: 2,
    /** #25 — Doktor başına İstanbul takvim ayında, bütün ürünlerin toplamı (A-2 eki 26.12.2026). */
    doktorAylikSiniri: 5,
  },
  tax: {
    /** #10 — (C-6) */
    varsayilanVergiOraniKodu: "KDV20",
  },
  kvkk: {
    /** #11 — (C-3) */
    saklamaSuresiYil: 10,
  },
  export: {
    /**
     * #12 — Fatura hazırlık sütun eşlemesi (K-4 §(6)-b): karşı programın içe alma şablonundaki
     * sütun başlıkları ve sırası; gerekiyorsa devreye almada dolar. `null` iken dosya veri setinin
     * kendi düzeniyle verilir (KARARLAR §5.26).
     * İadeler aynı dosyada artı tutarla yer alır: şablon `ISLEM_TIPI` sütununu taşımalıdır.
     */
    sablonTanimi: null as FaturaSablonu | null,
    /** #13 — (K-4 §6-d) */
    faturaGeriyeDonukUyariGun: 7,
  },
  belge: {
    /** #14 — Belge numarası önekleri (A-14, B-7; §B.4). */
    onekleri: ["SIP", "SVK", "IAD", "KNS", "TRF", "THS", "ACL", "VDF", "DZL"],
  },
  notifications: {
    /** #15 — (D-1) */
    enabled: false,
  },
  modules: {
    /**
     * #16 — Kongre modülü (K-6). K-6 varsayılan revizyonu — KARARLAR §5.24 (g): açık teslim edilir; değer kodda olduğu
     * için canlı dahil her kurulumda açıktır. Canlıda müşterinin hukuk danışmanının yazılı görüşü yoksa `false` yapılır
     * (YOL_HARITASI §5.2 kontrol listesi).
     */
    congress: true,
    /**
     * #26 — Cari takibi: bakiye, tahsilat, risk, kredi limiti, vade farkı (X-11, §1.3 (12) eki — KARARLAR §5.26).
     * Kapalı teslim edilir; sevkiyat ve iade cari hareket yazmayı sürdürür. Açılmadan önce RUNBOOK §3.
     */
    receivables: false,
  },
  zaman: {
    /** #17 — Dilim adı, ofset değil (E-1). */
    saatDilimi: "Europe/Istanbul",
  },
  auth: {
    /** #18 — Kayar (E-2). */
    oturumHareketsizlikSaat: 4,
    /** #19 — Kaymaz (E-2). */
    oturumMutlakSaat: 12,
    /** #20 — Art arda başarısız deneme eşiği. Eski `LoginAttempt` kodundan (X-9, ADR-004). */
    girisDenemeSiniri: 5,
    /** #21 — Eşik aşılınca kilit süresi (dakika). Eski `LoginAttempt` kodundan (X-9, ADR-004). */
    girisKilitDakika: 10,
  },
  import: {
    /** #22 — E-3 §(3): içe aktarım dosyasının azami boyutu. 1B-7f'de dolduruldu; devreye almada gözden geçirilir. */
    azamiDosyaBoyutMb: 5,
  },
} as const;
