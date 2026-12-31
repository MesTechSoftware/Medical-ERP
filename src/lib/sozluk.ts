import { formatla } from "@/lib/money";
import type { CloseReason, FreeReason } from "@/generated/prisma/enums";
import type { BlokKuralKodu } from "@/lib/onay-blogu";
import type { Bildirim, KuralKodu, Parametreler } from "@/lib/sonuc";
import { BRUT, TABAN_ETIKETI } from "@/lib/taban";

/**
 * Kural kodu → kullanıcı metni. Tek sözlük (X-4 §(3)): aynı kural her ekranda aynı cümledir.
 * Sunucu bu dosyayı okumaz (`hata-yuzeyi.test.ts`). Metin yetki ve varlık sızdırmaz (X-4 §(9)).
 */
export const KURAL_METNI: Record<KuralKodu, (p: Parametreler) => string> = {
  ALAN_ZORUNLU: () => "Bu alan zorunludur.",
  GEREKCE_ZORUNLU: () => "Gerekçe zorunludur.",
  GEREKCE_UZUN: (p) => `Gerekçe en çok ${p.azami} karakter olabilir.`,
  GECERSIZ_TUTAR: () => "Geçerli bir tutar giriniz.",
  GECERSIZ_MIKTAR: () => "Geçerli bir miktar giriniz.",
  GECERSIZ_TARIH: () => "Geçerli bir tarih giriniz.",
  TARIH_ARALIGI_TERS: () => "Bitiş günü başlangıç gününden önce olamaz.",
  GECERSIZ_TELEFON: () => "Geçerli bir telefon numarası giriniz (örn. 0532 123 45 67).",

  GIRIS_HATALI: () => "E-posta veya şifre hatalı.",
  GIRIS_KILITLI: (p) => `Çok fazla başarısız deneme. Lütfen ${p.dakika} dakika sonra tekrar deneyin.`,
  PAROLA_KISA: (p) => `Parola en az ${p.asgari} karakter olmalıdır.`,
  PAROLA_YAYGIN: () => "Bu parola çok yaygın; başka bir parola seçin.",
  PAROLA_MEVCUT_HATALI: () => "Mevcut parola hatalı.",
  PAROLA_TEKRAR_UYUSMUYOR: () => "Yeni parola ile tekrarı aynı değil.",
  PAROLA_DEGISMEDI: () => "Yeni parola geçici paroladan farklı olmalıdır.",

  KULLANICI_BULUNAMADI: () => "Kullanıcı bulunamadı.",
  EPOSTA_KAYITLI: () => "Bu e-posta zaten kayıtlı.",
  KENDINI_PASIFLESTIREMEZ: () => "Kendi hesabınızı pasifleştiremezsiniz.",
  SON_YONETICI: () => "Son aktif yönetici pasifleştirilemez.",
  PORTFOY_HEDEFI_SECILMEDI: (p) =>
    `Satıcının ${p.doktorSayisi} doktoru var. Doktorların devredileceği satıcıyı ya da "sahipsiz bırak"ı seçin.`,
  ESZAMANLI_DEGISIKLIK: () => "Aynı anda başka bir değişiklik yapıldı; tekrar deneyin.",

  TELEFON_KAYITLI: (p) =>
    p.portfoyunuzde === 1
      ? `Bu telefon numarası (${p.telefon}) zaten kendi portföyünüzde kayıtlı.`
      : `Bu telefon numarası (${p.telefon}) sistemde zaten kayıtlı. Yöneticinize başvurun.`,
  DOKTOR_KAPSAM_DISI: () => "Bu doktor sizin portföyünüzde değil.",
  DOKTOR_PASIF: () => "Doktor kaydı pasif durumda.",
  DOKTOR_BULUNAMADI: () => "Doktor bulunamadı.",
  DOKTOR_SAHIPSIZ: () =>
    "Bu doktorun sorumlu satıcısı yok. Yönetici bir satıcıya atayana kadar sipariş girilemez.",
  SAHIP_AKTIF_SATICI_DEGIL: () => "Doktorlar yalnız aktif bir satıcıya devredilebilir.",
  BAYI_SAHIP_ATANAMAZ: () => "Bayinin sorumlu satıcısı olmaz.",
  VERGI_KIMLIGI_GECERSIZ: () => "VKN 10, TCKN 11 haneli olmalı ve kontrol hanesi tutmalıdır.",
  GECERSIZ_EPOSTA: () => "Geçerli bir e-posta adresi giriniz.",
  EKSIK_FATURA_BILGISI: (p) =>
    `${p.sayi} carinin fatura bilgisi eksik (VKN/TCKN, fatura adresi ya da ili; tüzel kişide vergi dairesi).`,
  SAHIP_DEGISTI: () => "Bu doktorun sorumlu satıcısı değişti; sipariş kaydedilmedi.",
  DEVIR_DOKTOR_SECILMEDI: () => "Devredilecek doktor seçilmedi.",
  DEVIR_DEGISIKLIK_YOK: () => "Seçilen doktorlar zaten bu sahiplikte.",

  URUN_BULUNAMADI: () => "Ürün bulunamadı.",
  URUN_PASIF: (p) => `${p.urun} pasif durumda.`,
  URUN_KODU_KAYITLI: () => "Bu ürün kodu zaten kullanılıyor.",
  VERGI_ORANI_BULUNAMADI: () => "KDV oranı tanımlı değil.",
  FIYAT_SATIRI_CAKISIYOR: () => "Bu listede aynı ürün ve min. adet için satır zaten var.",
  URUN_SIPARISTE_KULLANILDI: () =>
    "Bu ürünün stok hareketi ya da siparişi olduğu için silinemez. Bunun yerine durumunu Pasif yapın.",
  FIYAT_COZUMLENEMEDI: (p) => `${p.urun} için fiyat çözümlenemedi.`,
  FIYAT_LISTESI_KODU_GECERSIZ: () => "Liste kodu 2–32 karakter olmalı; yalnız harf (A–Z), rakam, - ve _ kullanılabilir.",
  FIYAT_LISTESI_KODU_KAYITLI: () => "Bu liste kodu zaten kullanılıyor.",
  FIYAT_LISTESI_BULUNAMADI: () => "Fiyat listesi ya da satırı bulunamadı.",
  SIPARIS_KALEMI_GECERSIZ: () => "En az bir ürün ve geçerli miktar giriniz.",
  BEDELSIZ_ACIKLAMA_ZORUNLU: () => "Bedelsiz satırda \"Diğer\" sebebi için açıklama zorunludur.",
  SIPARIS_DURUMU_UYGUN_DEGIL: () => "Siparişin durumu bu işleme uygun değil; sayfayı yenileyin.",
  SIPARIS_IPTAL_EDILEMEZ: () =>
    "Sevk edilmiş, teslim edilmiş ya da zaten iptal edilmiş sipariş iptal edilemez; sevk edilen mal iade ile geri alınır.",
  SEVK_KALEMI_YOK: () => "Sevk edilecek en az bir kalem ve geçerli miktar giriniz.",
  KARGO_FIRMASI_GECERSIZ: () => "Kargo firması bulunamadı ya da pasif; listeden aktif bir firma seçiniz.",
  SEVK_MIKTARI_ASILDI: (p) => `${p.urun} için sevk edilebilecek kalan miktar ${p.kalan}.`,
  SEVKIYAT_BULUNAMADI: () => "Sevkiyat bulunamadı.",
  TAKIP_NO_UZUN: (p) => `Takip numarası en çok ${p.sinir} karakter olabilir.`,
  IRSALIYE_NO_UZUN: (p) => `İrsaliye numarası en çok ${p.sinir} karakter olabilir.`,
  SEVKIYAT_DEGISIKLIK_YOK: () => "Değişiklik yok; kayıt yazılmadı.",
  TOPLU_SECIM_YOK: () => "Kargolanacak sipariş seçin.",
  TOPLU_SINIR_ASILDI: (p) => `Bir seferde en çok ${p.sinir} sipariş kargolanabilir.`,
  TOPLU_HICBIRI_YAZILMADI: (p) => `Seçilen ${p.toplam} siparişin hiçbiri kargolanmadı; nedenleri aşağıda.`,
  TOPLU_KISMEN_YAZILDI: (p) => `${p.toplam} siparişin ${p.yazilan} tanesi kargolandı; kalanların nedenleri aşağıda.`,
  IADE_KALEMI_YOK: () => "İade edilecek en az bir kalem ve geçerli miktar giriniz.",
  TRANSFER_KALEMI_YOK: () => "En az bir ürün ve geçerli miktar giriniz.",
  DUZELTME_KALEMI_GECERSIZ: () => "Her satırda ürün, konum ve sıfırdan farklı tam sayı fark giriniz.",
  DUZELTME_SEBEBI_GECERSIZ: () => "Geçerli bir düzeltme sebebi seçiniz.",
  TRANSFER_KONUMU_GECERSIZ: () => "Kaynak ve hedef konum geçerli ve birbirinden farklı olmalıdır; hedef bir depo olmalıdır.",
  IADE_MIKTARI_ASILDI: (p) => `${p.urun} için iade edilebilecek miktar ${p.kalan}.`,

  ODEME_YONTEMI_BULUNAMADI: () => "Ödeme yöntemi bulunamadı.",
  TAHSILAT_BULUNAMADI: () => "Tahsilat bulunamadı.",
  TAHSILAT_ZATEN_IPTAL: () => "Bu tahsilat zaten iptal.",
  CARI_HAREKET_BULUNAMADI: () => "Cari hareket bulunamadı.",
  VADE_YALNIZ_BORC: () => "Vade yalnız borç hareketinde değişir.",
  TERS_KAYIT_UYGUN_DEGIL: () =>
    "Elle ters kayıt yalnız açılış ve vade farkı hareketinde yapılır; diğer hareketler kendi belgesiyle düzeltilir (iade, tahsilat iptali).",
  TERS_KAYIT_VAR: () => "Bu hareket zaten ters kayıtla çevrilmiş.",
  // X-6 §(6)/(7): tutar değil varlık; tahsilat borçlarla eşleştirilmez (20.10 eki).
  VADESI_GECMIS_HAREKET: (p) =>
    `Vadesi geçmiş hareket var; en eski vade ${String(p.enEskiVade).split("-").reverse().join(".")}. ` +
    "Tahsilatlar borçlarla eşleştirilmez; bu tarih o borcun hâlâ açık olduğunu göstermez.",
  // A-12-6: sipariş ve sevkiyat bilgi şeridi; borç tutarı yazılmaz (X-6 §(7)). Limit 0 = peşin çalışılan cari (A-12-7).
  LIMIT_ASILDI: (p) =>
    `${String(p.limit).replace(/[.,]0+$/, "") === "0" ? "Peşin çalışılan cari. " : ""}Limit aşıldı: risk ${formatla(p.risk)} / limit ${formatla(p.limit)}`,
  VADESI_GECMIS_BORC: (p) =>
    `Vadesi geçmiş borç var (en eski vade: ${String(p.enEskiVade).split("-").reverse().join(".")})`,
  MUHASEBE_KODU_EKSIK: (p) => `${p.sayi} carinin muhasebe kodu boş; muhasebe programında eşleşmeyebilir. Kod cari kartından girilir.`,
  // K-4 §(6)-d: sistem tarih hesaplar, vergisel sonucu hesaplamaz.
  FATURA_GERIYE_DONUK: (p) =>
    `${p.adet} satırın sevk tarihi ${p.gun} günden eski; e-Fatura geriye dönük en fazla ${p.gun} gün düzenlenebilir.`,
  // A-15 §(5): sistem "uygundur" demez; uyarı neyi kontrol etmediğini yazar.
  NAKIT_TEVSIK_LIMITI: (p) =>
    `Bu carinin aynı gün nakit tahsilat toplamı ${formatla(p.toplam)} (${TABAN_ETIKETI[BRUT]}); ${formatla(p.limit)} tevsik sınırını aşıyor. ` +
    "Bu uyarı yalnız aynı gün ve aynı cari için yapılan nakit tahsilatları toplar; bir faturanın parça parça " +
    "tahsil edilmesi hâlindeki yükümlülüğü değerlendirmez.",

  ICE_AKTARIM_DOSYA_GECERSIZ: (p) => `Dosya okunamadı: tek bir .xlsx dosyası, en fazla ${p.mb} MB olmalı.`,
  ICE_AKTARIM_KOLON_EKSIK: (p) => `Zorunlu kolon eksik: "${p.kolon}". Şablonu yeniden indirin.`,
  ICE_AKTARIM_KOLON_TANINMIYOR: (p) => `Tanınmayan kolon: "${p.kolon}". Şablonu yeniden indirin.`,
  ICE_AKTARIM_BOS: () => "Dosyada başlık satırından sonra veri yok.",
  ICE_AKTARIM_SATIR_HATALI: (p) => `${p.adet} satır hatalı; hiçbir kayıt yazılmadı. Hatalar düzeltilip dosya yeniden yüklenmeli.`,
  DEGER_KATALOG_DISI: (p) => `"${p.deger}" geçerli bir değer değil; şablondaki listeden seçin.`,
  PARTI_GERI_ALINAMAZ: () => "Partinin kayıtlarından en az biri bir belgeye bağlı; parti geri alınamaz. Düzeltme kayıt ekranından yapılır.",
  PARTI_GERI_ALINMAZ_TUR: () => "Bu tür parti geri alınmaz; düzeltme ters kayıt ya da stok düzeltmesiyle yapılır.",
  PARTI_ZATEN_GERI_ALINDI: () => "Bu parti zaten geri alınmış.",
  TUTAR_NEGATIF: () => "Tutar negatif olamaz; işaret yerine Yön kolonunu (BORC / ALACAK) kullanın.",
  CARI_BULUNAMADI: () => "Bu telefonla kayıtlı cari yok.",
  ACILIS_KAYITLI: (p) =>
    p.satirlar ? `Aynı cari dosyada birden çok kez geçiyor (satır ${p.satirlar}); carinin tek açılış hareketi olur.` : "Bu carinin açılış hareketi zaten var; düzeltme ters kayıtla yapılır.",
  STOK_KONUMU_BULUNAMADI: () => "Bu kodla aktif stok konumu yok.",
  ACILIS_STOGU_TEKRAR: (p) => `Aynı ürün ve konum dosyada birden çok kez geçiyor (satır ${p.satirlar}).`,
  NEGATIF_STOK: (p) => `Stok yetersiz${p.urun ? ` (${p.urun})` : ""}: işlem sonrası stok ${p.sonra} adet olur.`,
  BEDELSIZ_ONAYI: (p) =>
    p.sinir === "aylik"
      ? `Numune sınırı aşıldı: bu ay doktor için ${p.adet} adet (sınır ${p.azami}); yönetici onayı gerektirir.`
      : p.sinir === "siparis"
        ? `Numune sınırı aşıldı (${p.urun}: siparişte ${p.adet} adet, sınır ${p.azami}); yönetici onayı gerektirir.`
        : `Bedelsiz satır (${p.urun}, ${BEDELSIZ_SEBEP_ADI[p.sebep as FreeReason] ?? p.sebep}) yönetici onayı gerektirir.`,
  // Sınırın tutarı yazılmaz: metni satıcı ve operasyon da görür (A-10-7).
  TABAN_FIYAT: (p) => `Birim fiyat en düşük satış fiyatının altında (${p.urun}); yönetici onayı gerektirir.`,
  LISTE_FIYATI_TABAN_ALTI: (p) => `Liste fiyatı en düşük satış fiyatının (${formatla(p.taban)}) altında olamaz.`,
  TABAN_LISTE_FIYATINI_ASIYOR: (p) => `En düşük satış fiyatı, “${p.liste}” listesindeki ${formatla(p.fiyat)} fiyatından yüksek olamaz.`,
  ISKONTO_TAVANI: (p) => `İskonto tavanı aşıldı (${p.urun}: %${p.oran}, tavan %${p.tavan}); yönetici onayı gerektirir.`,
  BIRIM_FIYAT_GECERSIZ: (p) => `Birim fiyat sıfırdan büyük olmalı${p.urun ? ` (${p.urun})` : ""}; ücretsiz kalem için Bedelsiz seçin.`,
  NEGATIF_STOK_YONETICI_GEREKIR: (p) =>
    `Stok yetersiz${p.urun ? ` (${p.urun})` : ""}: işlem sonrası stok ${p.sonra} adet olur. Bu işlemi yalnız yönetici gerekçeyle yapabilir; önce stok düzeltmesi gerekebilir.`,
  ONAY_BEKLIYOR: () => "Bu sipariş yönetici onayı bekliyor; karar verilmeden sevk edilemez.",
  ONAY_REDDEDILDI: () => "Bu siparişin onay talebi reddedildi; sevk edilemez.",
  ONAY_KARARI_VERILMIS: () => "Bu onay talebine zaten karar verilmiş.",

  KONGRE_BULUNAMADI: () => "Kongre bulunamadı.",
  KONGRE_KATILIM_BULUNAMADI: () => "Kongre katılım kaydı bulunamadı.",
  KONGRE_KATILIM_ZATEN_IPTAL: () => "Bu kongre katılımı zaten iptal edilmiş.",
  KONGRE_YALNIZ_DOKTOR: () => "Kongre katılımcısı yalnız doktor carisi olabilir.",
  KONGRE_AYNI_DOKTOR: () => "Bu doktor bu kongreye zaten kayıtlı.",
  KONGRE_KONTENJAN: (p) => `Kongrenin kontenjanı (${p.kontenjan}) dolu.${yoneticiNotu(p)}`,
};

/** Kongre kontenjanında `OPERASYON`'a: kaydı yalnız yönetici gerekçeyle yapar (KARARLAR §5.24 (j), §5.25 (l)). */
function yoneticiNotu(p: Parametreler): string {
  return p.yoneticiGerekir === 1 ? " Bu kaydı yalnız yönetici gerekçeyle yapabilir." : "";
}

/** Onay bekleyenler ekranında bloğun kural adı (A-8); blok parametre saklamaz. */
export const BLOK_KURAL_ADI: Record<BlokKuralKodu, string> = {
  NEGATIF_STOK: "Negatif stok",
  BEDELSIZ_ONAYI: "Bedelsiz satır",
  TABAN_FIYAT: "En düşük satış fiyatı",
  ISKONTO_TAVANI: "İskonto tavanı",
};

/** Bedelsiz satır sebebi (A-2 eki 20.10.2026). */
export const BEDELSIZ_SEBEP_ADI: Record<FreeReason, string> = {
  NUMUNE: "Numune",
  PROMOSYON: "Promosyon",
  MAL_FAZLASI: "Mal fazlası",
  DIGER: "Diğer",
};

/** Kalanı kapatma gerekçesi (A-3 eki). */
export const KAPATMA_GEREKCESI_ADI: Record<CloseReason, string> = {
  TEDARIK_EDILEMEDI: "Tedarik edilemedi",
  MUSTERI_VAZGECTI: "Müşteri vazgeçti",
  DIGER: "Diğer",
};

export function bildirimMetni(b: Pick<Bildirim, "kural_kodu" | "parametreler">): string {
  return KURAL_METNI[b.kural_kodu](b.parametreler);
}
