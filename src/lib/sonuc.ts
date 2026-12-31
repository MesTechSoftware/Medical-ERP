/**
 * İş sonucu sözleşmesi — X-4 §(1)–(7), §0.3. Bütün server action'lar `IslemSonucu` döner;
 * iş hatası `throw` edilmez (`throw` = teknik hata → X-3).
 *
 * Sunucu metin üretmez: `kural_kodu` + `parametreler` döner, metin `sozluk.ts`'ten gelir
 * (X-4 §(3)). Bu dosya sunucu ve istemci tarafından okunur; veritabanına dokunmaz.
 */

/** §0.3'ün üç kademesi. Dördüncü hâl (salt kayıt alanı) bildirim üretmez (X-4 §(1)). */
export type Kademe = "SERT" | "YUMUSAK" | "BILGI";

export type Durum = "BASARILI" | "ENGELLENDI" | "ONAY_GEREKLI" | "BASARILI_UYARILI";

/** Kural kodu kataloğu — kodda kapalıdır (X-4 §(3), §0.1.1); metni `sozluk.ts`'te. */
export const KURAL_KODLARI = [
  // Form girdisi
  "ALAN_ZORUNLU",
  "GEREKCE_ZORUNLU",
  "GEREKCE_UZUN",
  "GECERSIZ_TUTAR",
  "GECERSIZ_MIKTAR",
  "GECERSIZ_TARIH",
  "GECERSIZ_TELEFON",
  "TARIH_ARALIGI_TERS",
  // Giriş ve parola (E-2)
  "GIRIS_HATALI",
  "GIRIS_KILITLI",
  "PAROLA_KISA",
  "PAROLA_YAYGIN",
  "PAROLA_MEVCUT_HATALI",
  "PAROLA_TEKRAR_UYUSMUYOR",
  "PAROLA_DEGISMEDI",
  // Kullanıcı yönetimi (E-2)
  "KULLANICI_BULUNAMADI",
  "EPOSTA_KAYITLI",
  "KENDINI_PASIFLESTIREMEZ",
  "SON_YONETICI",
  "PORTFOY_HEDEFI_SECILMEDI",
  "ESZAMANLI_DEGISIKLIK",
  // Cari ve sahiplik (X-13, X-15, X-17)
  "TELEFON_KAYITLI",
  "DOKTOR_KAPSAM_DISI",
  "DOKTOR_PASIF",
  "DOKTOR_BULUNAMADI",
  "DOKTOR_SAHIPSIZ",
  "SAHIP_AKTIF_SATICI_DEGIL",
  "BAYI_SAHIP_ATANAMAZ",
  "SAHIP_DEGISTI",
  "DEVIR_DOKTOR_SECILMEDI",
  "DEVIR_DEGISIKLIK_YOK",
  "VERGI_KIMLIGI_GECERSIZ",
  "GECERSIZ_EPOSTA",
  "EKSIK_FATURA_BILGISI",
  // Ürün ve sipariş
  "URUN_BULUNAMADI",
  "URUN_PASIF",
  "URUN_KODU_KAYITLI",
  "VERGI_ORANI_BULUNAMADI",
  "FIYAT_SATIRI_CAKISIYOR",
  "URUN_SIPARISTE_KULLANILDI",
  "FIYAT_COZUMLENEMEDI",
  "FIYAT_LISTESI_KODU_GECERSIZ",
  "FIYAT_LISTESI_KODU_KAYITLI",
  "FIYAT_LISTESI_BULUNAMADI",
  "LISTE_FIYATI_TABAN_ALTI",
  "TABAN_LISTE_FIYATINI_ASIYOR",
  "SIPARIS_KALEMI_GECERSIZ",
  "BEDELSIZ_ACIKLAMA_ZORUNLU",
  "SIPARIS_DURUMU_UYGUN_DEGIL",
  "SIPARIS_IPTAL_EDILEMEZ",
  "SEVK_KALEMI_YOK",
  "KARGO_FIRMASI_GECERSIZ",
  "TOPLU_HICBIRI_YAZILMADI",
  "TOPLU_KISMEN_YAZILDI",
  "SEVK_MIKTARI_ASILDI",
  "SEVKIYAT_BULUNAMADI",
  "TAKIP_NO_UZUN",
  "IRSALIYE_NO_UZUN",
  "SEVKIYAT_DEGISIKLIK_YOK",
  "TOPLU_SECIM_YOK",
  "TOPLU_SINIR_ASILDI",
  "IADE_KALEMI_YOK",
  "TRANSFER_KALEMI_YOK",
  "TRANSFER_KONUMU_GECERSIZ",
  "DUZELTME_KALEMI_GECERSIZ",
  "DUZELTME_SEBEBI_GECERSIZ",
  "IADE_MIKTARI_ASILDI",
  // Tahsilat ve cari hareket
  "ODEME_YONTEMI_BULUNAMADI",
  "TAHSILAT_BULUNAMADI",
  "TAHSILAT_ZATEN_IPTAL",
  "CARI_HAREKET_BULUNAMADI",
  "VADE_YALNIZ_BORC",
  "TERS_KAYIT_UYGUN_DEGIL",
  "TERS_KAYIT_VAR",
  "NAKIT_TEVSIK_LIMITI",
  "VADESI_GECMIS_HAREKET",
  // Sipariş ve sevkiyat bilgi şeridi (A-12-6)
  "LIMIT_ASILDI",
  "VADESI_GECMIS_BORC",
  // Dışa aktarım (D-5, K-4 §(6))
  "MUHASEBE_KODU_EKSIK",
  "FATURA_GERIYE_DONUK",
  // İçe aktarım (D-6, X-16, E-3)
  "ICE_AKTARIM_DOSYA_GECERSIZ",
  "ICE_AKTARIM_KOLON_EKSIK",
  "ICE_AKTARIM_KOLON_TANINMIYOR",
  "ICE_AKTARIM_BOS",
  "ICE_AKTARIM_SATIR_HATALI",
  "DEGER_KATALOG_DISI",
  "PARTI_GERI_ALINAMAZ",
  "PARTI_GERI_ALINMAZ_TUR",
  "PARTI_ZATEN_GERI_ALINDI",
  "TUTAR_NEGATIF",
  "CARI_BULUNAMADI",
  "ACILIS_KAYITLI",
  "STOK_KONUMU_BULUNAMADI",
  "ACILIS_STOGU_TEKRAR",
  // OnayBlogu (A-8)
  "NEGATIF_STOK",
  "BEDELSIZ_ONAYI",
  "TABAN_FIYAT",
  // Yalnız eski kayıtlar: yeni blok açılmaz (KARARLAR §5.26).
  "ISKONTO_TAVANI",
  "BIRIM_FIYAT_GECERSIZ",
  "NEGATIF_STOK_YONETICI_GEREKIR",
  "ONAY_BEKLIYOR",
  "ONAY_REDDEDILDI",
  "ONAY_KARARI_VERILMIS",
  // Kongreler (K-6, KARARLAR §5.24, §5.25) — kontenjan yumuşaktır ama onay bloğu açmaz (§5.24 (j)); yıllık / yurt
  // dışı sınır ve uzmanlık beyanı kodları §5.25 (l) ile kalktı.
  "KONGRE_BULUNAMADI",
  "KONGRE_KATILIM_BULUNAMADI",
  "KONGRE_KATILIM_ZATEN_IPTAL",
  "KONGRE_YALNIZ_DOKTOR",
  "KONGRE_AYNI_DOKTOR",
  "KONGRE_KONTENJAN",
] as const;

export type KuralKodu = (typeof KURAL_KODLARI)[number];

export type Parametreler = Record<string, string | number>;

/** Tek bir iş kuralı bildirimi. `alan` verilirse `SERT` bildirim o form alanının altında gösterilir. */
export type Bildirim = {
  kademe: Kademe;
  kural_kodu: KuralKodu;
  parametreler: Parametreler;
  alan?: string;
};

export type IslemSonucu = {
  durum: Durum;
  /** Bildirimlerin en yükseği — akışı o belirler (X-4 §(7)). Bildirim yoksa `null`. */
  kademe: Kademe | null;
  /** Bütün bildirimler, kademeye göre sıralı; hiçbiri atılmaz (X-4 §(7)). */
  bildirimler: Bildirim[];
  /** Başarı sonucunun parametreleri (ör. devredilen doktor sayısı); metin UI'dadır. */
  parametreler?: Parametreler;
};

const SIRA: Record<Kademe, number> = { SERT: 0, YUMUSAK: 1, BILGI: 2 };

export function sert(kural_kodu: KuralKodu, parametreler: Parametreler = {}, alan?: string): Bildirim {
  return alan ? { kademe: "SERT", kural_kodu, parametreler, alan } : { kademe: "SERT", kural_kodu, parametreler };
}

export function yumusak(kural_kodu: KuralKodu, parametreler: Parametreler = {}): Bildirim {
  return { kademe: "YUMUSAK", kural_kodu, parametreler };
}

export function bilgi(kural_kodu: KuralKodu, parametreler: Parametreler = {}): Bildirim {
  return { kademe: "BILGI", kural_kodu, parametreler };
}

/**
 * Bildirimlerden sonuç: en yüksek kademe akışı belirler (X-4 §(4)/(7)).
 * `SERT` → `ENGELLENDI` · `YUMUSAK` → `ONAY_GEREKLI` · `BILGI` → `BASARILI_UYARILI` · yok → `BASARILI`.
 * Gerekçeyle geçilmiş yumuşak kısıtın `BASARILI_UYARILI` sonucu `OnayBlogu`'nundur (A-8).
 */
export function sonucOlustur(bildirimler: readonly Bildirim[], parametreler?: Parametreler): IslemSonucu {
  const sirali = [...bildirimler].sort((a, b) => SIRA[a.kademe] - SIRA[b.kademe]);
  const kademe = sirali[0]?.kademe ?? null;
  const durum: Durum =
    kademe === "SERT"
      ? "ENGELLENDI"
      : kademe === "YUMUSAK"
        ? "ONAY_GEREKLI"
        : kademe === "BILGI"
          ? "BASARILI_UYARILI"
          : "BASARILI";
  return parametreler ? { durum, kademe, bildirimler: sirali, parametreler } : { durum, kademe, bildirimler: sirali };
}

export function basarili(parametreler?: Parametreler): IslemSonucu {
  return sonucOlustur([], parametreler);
}

/**
 * Toplu işlemin üst sonucu satır sonuçlarından türer: hepsi yazıldıysa başarılı, hiçbiri yazılmadıysa engel,
 * bir kısmı yazıldıysa bilgi kademesinde uyarılı. Satır ayrıntısı `satirlar`'dadır (toplu kargo, A-3-3).
 */
export function topluUstSonuc(yazildi: readonly boolean[]): IslemSonucu {
  const yazilan = yazildi.filter(Boolean).length;
  if (yazilan === yazildi.length) return basarili();
  if (yazilan === 0) return engel("TOPLU_HICBIRI_YAZILMADI", { toplam: yazildi.length });
  return sonucOlustur([bilgi("TOPLU_KISMEN_YAZILDI", { yazilan, toplam: yazildi.length })]);
}

/** Gerekçe metninin azami uzunluğu — bütün gerekçe isteyen akışlarda aynı (X-18). */
export const GEREKCE_AZAMI = 500;

/**
 * Gerekçe denetimi (metin kırpılmış verilir): boşsa `GEREKCE_ZORUNLU`, uzunsa `GEREKCE_UZUN`; geçerliyse `null`.
 * Uzunluk tarayıcının `maxLength` sayımıyla aynıdır: form gönderiminde satır sonu CRLF olur, tek karakter sayılır.
 */
export function gerekceHatasi(metin: string, alan?: string): Bildirim | null {
  if (metin === "") return sert("GEREKCE_ZORUNLU", {}, alan);
  if (metin.replace(/\r\n/g, "\n").length > GEREKCE_AZAMI) return sert("GEREKCE_UZUN", { azami: GEREKCE_AZAMI }, alan);
  return null;
}

/** `gerekceHatasi`'nın action dönüşü: geçersiz gerekçede engel, geçerliyse `null`. */
export function gerekceEngeli(metin: string, alan?: string): IslemSonucu | null {
  const h = gerekceHatasi(metin, alan);
  return h ? sonucOlustur([h]) : null;
}

/** Tek `SERT` bildirimle engel — action'ların en sık dönüşü. */
export function engel(kural_kodu: KuralKodu, parametreler: Parametreler = {}, alan?: string): IslemSonucu {
  return sonucOlustur([sert(kural_kodu, parametreler, alan)]);
}

/**
 * Yetkisiz kullanıcı gerekçe yazdı, belge onaya gitti (A-8, X-4 §(4) `YUMUSAK` — "onaya gönderildi").
 * İşlem engellenmedi ama sonuç doğuran adım yapılmadı; bildirimler gösterilir, hiçbiri atılmaz.
 */
export function onayaGonderildi(bildirimler: readonly Bildirim[]): IslemSonucu {
  return { durum: "BASARILI_UYARILI", kademe: "YUMUSAK", bildirimler: [...bildirimler], parametreler: { onayaGonderildi: 1 } };
}
