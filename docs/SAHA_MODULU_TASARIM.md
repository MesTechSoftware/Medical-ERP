# Saha modülü — tasarım (karar üretmez)

> **Kapsam uyarısı.** `KARARLAR.md` §3.5 **mobil uygulamayı** ve saha bildirimini (A-4 konsinye bağlamında) kapsam dışı sayar.
> Bu belge tasarımdır: karar üretmez, kod ve migration içermez. Karar gerektiren her nokta **KARAR GEREKİR** ile
> işaretlidir. Modülün yazılabilmesi için önce §3.5'e ürün sahibi eki gerekir.

**Ortak kurallar** (dört madde için de geçerli):

- Modül çekirdek tablosuna kolon ekleyemez; verisi kendi tablolarındadır, FK modülden çekirdeğe gider (§1.3).
- Modül kapalıysa tabloları yine oluşur ve boş durur (§C); açık/kapalı yalnız `modulAcikMi()` ile okunur.
- Modül çekirdeğin tek çağrı noktası listesine fonksiyon ekleyemez (§(9)).
- `AuditModule` ve `ImportDataType` çekirdek enum'larıdır; yeni değer **KARAR GEREKİR**.
- `policy.ts` değeri bütün kurulumlara uygulanır; `modules.saha` da öyle.
- Kilit sırası değişmez (ADR-008 / ADR-012); aşağıdaki tasarımlarda yeni kilit yoktur.

---

## B1. Son 12 ayın satışlarını içe aktarma

**Amaç.** Geçmiş alımlar görünsün (B3'ün girdisi); stok, cari bakiye, prim ve belge numaraları **etkilenmesin**.

**Seçenekler.**

| Yol | Sonuç |
|---|---|
| Gerçek sipariş/sevkiyat olarak yazmak | **Uygun değil:** stok düşer, cari borç ve prim doğar, `SIP`/`SVK` sayacı harcanır, sayılan belgelere girer; açılış bakiyesiyle (A-6) çift sayım olur |
| **Ayrı salt-okunur kayıt tablosu (öneri)** | Hiçbir hesaba girmez; yalnız B3 ve cari geçmiş görünümü okur |

`prisma/seed-gecmis.ts` bu iş için kullanılamaz: yalnız demo içindir, canlıda çalışmaz ve gerçek belge üretir.

**Veri modeli (öneri).** `GecmisSatis`: `id`, `doctorId` (FK), `productId` (FK), `tarih` (date), `adet` (>0),
`importBatchId` (FK `ImportBatch`). Tutar **tutulmaz** (**KARAR GEREKİR:** tutar gerekiyor mu; tutulursa ciro
raporlarına asla girmeyeceği yazılmalı). Yeni `ImportDataType = GECMIS_SATIS` — **KARAR GEREKİR** (çekirdek enum).

**Kurallar.** Cari ve ürün koduyla eşleşir, eşleşmeyen satır reddedilir (ADR-006 tek tanım, X-16). Aynı dosya iki kez
yüklenirse çift kayıt önlenir: partiyi geri alma ya da (cari, ürün, tarih) tekrarını reddetme — **KARAR GEREKİR**.
Canlıya geçiş tarihinden sonraki satır reddedilir (canlı siparişle çakışmasın).

| | |
|---|---|
| Etkilenen kararlar | X-16 ve ADR-006 (içe aktarım), A-6, K-7 (veri standardizasyonu ayrı kalem), C-3 (saklama süresi) |
| Migration | 1 yeni tablo, 1 enum değeri |
| Büyüklük | Orta (şablon, önizleme, yazım, testler) |
| Riskler | Kaynak verideki cari/ürün kodları eşleşmeyebilir; geçmiş verinin doğruluğu müşterinindir; "raporda neden yok" beklentisi |

**Kabul kriterleri (taslak).** İçe aktarım sonrası stok, cari bakiye, prim raporu, ciro ve belge sayaçları **aynıdır**;
eşleşmeyen satır hiçbir şey yazdırmaz; yalnız `YONETICI` yükler; aynı partinin tekrarı çift kayıt üretmez.

---

## B2. Ziyaret kaydı ve kısa not

**Veri modeli (öneri).** `Ziyaret`: `id`, `doctorId` (FK), `yapanId` (FK `User`), `tarih` (date), `not` (≤500),
`createdAt`, `iptalAt`, `iptalGerekcesi`. Silme yoktur, iptal vardır (§0.2). Doktor kartına kolon eklenmez.

**Yetki.** `SATICI` yalnız `kapsamliDoktorlariGetir()` kapsamındaki doktora yazar ve okur. `YONETICI` hepsini okur.
**KARAR GEREKİR:** `OPERASYON` görür mü; devirden sonra yeni sahip eski notları görür mü, eski sahip kendi notunu
görmeye devam eder mi.

**Ekranlar.** Doktor kartında "Ziyaretler" bölümü (modül sayfasından bağlanır) ve telefonda tek elle doldurulan kısa
form: doktor, tarih (varsayılan bugün), not.

**Uyarı.** Not alanının altında her zaman görünür metin: **"Hasta bilgisi yazmayın."** Sistem metni denetlemez ve
"uygunsa kaydedildi" iması vermez.

| | |
|---|---|
| Etkilenen kararlar | §3.5, §1.3, C-3 (kişisel veri; sağlık verisi özel niteliklidir), D-2, X-13, X-17, X-18 (denetim) |
| Migration | 1 tablo; `AuditModule` değeri (**KARAR GEREKİR**) |
| Büyüklük | Orta |
| Riskler | Serbest metne hasta/sağlık verisi yazılması (uyarı engellemez); satıcının izlenmesi algısı; saklama ve imha süresi belirsiz (**KARAR GEREKİR**) |

**Kabul kriterleri (taslak).** Satıcı başkasının doktoruna ziyaret yazamaz ve okuyamaz; iptal edilen ziyaret listede
iptal olarak kalır; uyarı metni formda her zaman görünür; modül kapalıyken menü öğesi yok, adres bulunamadı döner;
ziyaret kaydı hiçbir ciro, bakiye, prim veya kongre hesabını değiştirmez.

---

## B3. "Bugün kime gitmeliyim?"

**Kural (öneri).** Doktorun **kendi** alım aralığı:

1. Alım günleri = sayılan siparişlerin bedelli satır içeren günleri + (B1 varsa) geçmiş satış günleri, son 12 ay.
   Aynı gün tek alımdır.
2. En az 3 alım günü varsa **tipik aralık** = ardışık günler arası farkların ortancası.
3. **Gecikme oranı** = son alımdan bu yana gün / tipik aralık. 1 ve üzeri listeye girer, büyükten küçüğe sıralanır.
4. Temsilci her satırda nedeni görür: *"Genelde 30 günde bir alıyor · son alım 45 gün önce"*.

**Az veri ve yeni doktor.** 1–2 alım: ayrı "henüz düzen oluşmadı" listesi (son alım tarihiyle). Hiç alım yok: ayrı
"yeni" listesi. İkisi de orana karıştırılmaz; tahmin üretilmez.

Değerler saklanmaz, her okumada hesaplanır. Liste öneridir: atama, görev ya da hedef üretmez.

**KARAR GEREKİR:** pencere (12 ay), asgari alım sayısı (3), eşik (1,0); numune satırı alım sayılır mı (öneri: hayır);
son ziyaret sıralamayı etkiler mi (B2 ile).

| | |
|---|---|
| Etkilenen kararlar | A-5 (sayılan belgeler), X-13/D-2 (kapsam), §0.4 (saklı birikim yok) |
| Migration | Yok (B1 olmadan da çalışır; ilk aylarda veri az olur) |
| Büyüklük | Küçük–orta |
| Riskler | Mevsimsellik ve toplu alım aralığı bozar; az veride yanlış güven; 12 ay dolmadan B1'siz liste neredeyse boş |

**Kabul kriterleri (taslak).** Satıcı yalnız kendi doktorlarını görür; 3'ten az alımlı doktor oranlı listeye girmez;
teklif ve iptal sipariş sayılmaz; her satır nedenini gösterir; aynı veriyle sıra değişmez.

---

## B4. Ana ekrana ekleme (PWA) ve yarım kalan sipariş

**Ana ekrana ekleme.** Web uygulama bildirimi (`src/app/manifest.ts`) ve simgeler. Ad ve logo kuruluma göre değişir
(`APP_BRAND`, `APP_LOGO`), bu yüzden bildirim dinamik üretilir. Kod yazmadan önce projedeki Next sürümünün
`node_modules/next/dist/docs/` kılavuzu okunur. Service worker'ın kurulabilirlik için gerekip gerekmediği hedef
tarayıcılarda **doğrulanmalıdır**. **KARAR GEREKİR:** ana ekrana ekleme §3.5'teki "mobil uygulama" sayılır mı.

**Yarım kalan sipariş.** Form durumu telefonda (`localStorage`), kullanıcı kimliğine göre anahtarlanır:

- Saklanan: cari ve ürün **kimlikleri**, adet, girilen fiyat, bedelsiz sebebi. Doktor adı, bakiye ve gerekçe metni
  saklanmaz.
- Fiyat ve stok açılışta sunucudan yeniden okunur; taslak hiçbir şeyi dondurmaz. Sunucu her zaman yeniden doğrular.
- Gönderim başarılıysa ve çıkışta silinir; 24 saatten eski taslak atılır; başka kullanıcı girince öncekinin taslağı
  temizlenir (**KARAR GEREKİR:** süre ve ortak cihaz kuralı).

**Kapsam dışı:** çevrimdışı gönderim, kuyruk, arka planda eşitleme (X-3: offline mod yok).

| | |
|---|---|
| Etkilenen kararlar | §3.5, X-3, ADR-009 (mobil web), E-2 (oturum 4 sa/12 sa), C-3 |
| Migration | Yok |
| Büyüklük | Küçük |
| Riskler | Ortak telefonda taslağın görülmesi; silinen/pasif ürün içeren eski taslak; iOS'ta depolama tarayıcı tarafından temizlenebilir |

**Kabul kriterleri (taslak).** Sayfa yenilenince taslak geri gelir; başarılı gönderimden ve çıkıştan sonra gelmez;
başka kullanıcı göremez; pasif ürünlü taslak gönderilince sunucu reddeder ve form bozulmaz; bağlantı yokken sipariş
gönderilmiş gibi gösterilmez.

---

## Önerilen sıra

B4 (küçük, veri istemez) → B1 (B3'ün verisi) → B2 → B3. **KARAR GEREKİR:** sıra ve modülün kapsamı.
