# Bayiler ayrı sayfa ve kongre toparlaması — tasarım spec'i (01.12.2026)

> **Belge sınıfı: plan (YOL_HARITASI §7.1-A) — karar üretmez.** Kararlar `KARARLAR.md` §5.25'tedir (X-8 §(5) eki
> (a)–(g), §5.24 Raporlar eki (h)–(j), kongre revizyonu (k)–(r)); kriterler `KABUL_KRITERLERI.md` X-8-10…18,
> K-6-10…13 ve tarihli notlu X-8-2, X-8-4, X-8-5, K-6-2, K-6-3, K-6-4, K-6-6, K-6-8, K-6-9.
> **Şema değişmez, migration yoktur.** Dal: `revize/bayi-sayfasi-kongre-toparlama`.

## 0. Talepten sapma (ürün sahibi kararı, 01.12.2026)

- **Ciro kongre ekranlarına girmez** (§5.25 (n)). Talepteki üç ciro gösterimi uygulanmaz: K1'deki seçici cirosu, K3'teki
  "Dönem/Yıl cirosu" sütunu ve K4'teki özet kutusu cirosu. Doktor bazlı görünüm masraf ve katılım gösterir; varsayılan
  sıra masrafa göredir.
- **Sözleşme eki 9. madde metni** güncellendi (§5.25 (q); `SOZLESME_EKI.md` satırına tarihli not).
- **Yeni kriterlerin test kolonu şimdilik yalnız `5.25`'tir** (TESTSIZ). `izlenebilirlik.test.ts`, kriterin andığı
  test dosyasının depoda olmasını ister. Bu yüzden her commit, testini yazdığı kriterin kolonuna dosyayı o commit'te
  ekler. Planlanan dosyalar §4'tedir.

## 1. Bayiler (§5.25 (a)–(g))

### 1.1 Ortak sayfa tanımı — kopya yok
- `src/lib/doktor-listesi/` altında sayfa tanımı: `CARI_SAYFALARI = { "/doctors": { sinif: "DOKTOR", ... }, "/dealers":
  { sinif: "BAYI", ... } }`. Tanım şu bilgileri taşır: sekmeler, sütun anahtarları, çerez adı, KPI etiketleri, "Yeni …"
  düğmesi, alt başlık, sahiplik izleri (satıcı sütunu, devir, Sahipsiz) var/yok.
- `DoktorYolu` → `"/doctors" | "/dealers" | "/my-doctors"`. `doktorAdresi`, `etkinSuzgecler` ve `SuzgecCubugu` yolu
  parametre olarak alır; `action="/doctors"` ve "Temizle" sabitleri kalkar.
- `DoktorTablosu`, `DoktorPaneli`, `KpiKartlari` ve `SuzgecCubugu` `src/app/(admin)/doctors/` altında kalır. `/dealers`
  sayfası onları içe aktarır (`orders/new` → `my-orders/OrderForm` deseni).

### 1.2 Menü ve dashboard özeti (A1 — X-8-10)
- `menu.ts` "Katalog & Cari": `/doctors` "Doktorlar" ve `/dealers` "Bayiler" (ikon: `Store`). `/dealers`
  `YALNIZ_YONETICI`'de değildir. `menu.test.ts`: `ANA_MENU` 16 öğe.
- `OZET_SIRASI`'na `/dealers` eklenir. `SAYFA_SAYILARI`: `/doctors` aktif `DOKTOR`, `/dealers` aktif `BAYI` sayar.
  `SayfaSeridi.BIRIM`: "aktif doktor" / "aktif bayi". `sayfa-ozeti.test.ts`: OPERASYON 8 kutu.
  e2e `dashboard.spec.ts` ve `operasyon.spec.ts` listeleri güncellenir.
- `SATICI` → `(admin)/layout.tsx` `requireStaff` ile kendi ana sayfasına gider; ek kod yoktur, e2e ile doğrulanır.

### 1.3 `/doctors` (A2 — X-8-11)
- Sınıf sabit `DOKTOR`. `doktorListesi` ve `doktorKpileri(sinif)` sınıfı sayfa tanımından alır. Sekmeler Tümü ·
  Sahipsiz · Eksik fatura bilgisi; `SinifSecici` panelden kalkar.
- KPI: "Toplam Doktor" · Aktif · Sahipsiz · Eksik fatura bilgisi. Alt başlık "Doktor carileri, satıcı devirleri".
- `?sinif=BAYI` → `redirect("/dealers?…")`: bölge, durum, fatura, sessiz, son sipariş ve `per` korunur; satıcı ve
  sahipsiz düşer. `?sinif=DOKTOR` yok sayılır. `?detay=<bayi>` → `/dealers?detay=`.

### 1.4 `/dealers` (A3 — X-8-12, X-8-13)
- `src/app/(admin)/dealers/page.tsx`, `requireStaff`. Sütun anahtarları:
  `bolge | telefon | fiyatListesi | siparis | sonSiparis | bakiye | durum`. Çerez `bayi-sutunlar`;
  `sutun-listeleri.ts`'e `"/dealers"` girdisi eklenir (yetki `personel`).
- `LISTE_EKI` → `priceList: { select: { code, name } }`.
- Sekmeler Tümü · Eksik fatura bilgisi. Satıcı sütunu, devir kutusu, Sahipsiz bandı ve panelde sınıf/satıcı alanı yok.
  KPI: Toplam Bayi · Aktif · Eksik fatura bilgisi (`doktorKpileri("BAYI")`, sahipsiz sayılmaz).
- `bakiye.tsx`: `bakiyeEtiketi(yon, sinif)`. Bayide "Bayi borçlu" / "Bayi alacaklı", doktorda bugünkü metin, ikisinde
  "Bakiye kapalı". Bütün çağıranlar sınıfı geçer (doktorlar, tahsilat paneli; satıcı ekranları `DOKTOR`).

### 1.5 Bayi detayı (A4 — X-8-14)
- `DoktorPaneli`: bayide Klinik, Sorumlu satıcı ve Devir geçmişi bölümleri yok. Bağlantılar `cariYolu(id, sinif)`
  yardımcısından üretilir.
- Tam detay: `doctors/[id]/page.tsx` gövdesi ortak sunucu bileşenine (`CariDetayi`) taşınır. `doctors/[id]` ve
  `dealers/[id]` ince rotalardır; yanlış sınıfı karşı rotaya yönlendirirler. `edit` de aynı biçimdedir.
- `createCari` / `updateCari`: `redirect(cariYolu(id, sinif))`, `revalidatePath` hem `/doctors` hem `/dealers`. Öbür
  action'ların `revalidatePath("/doctors")` çağrılarına `/dealers` eklenir (imports, orders, collections).
- Sınıfa bağlı bağlantılar: `ListePaneli` (`/doctors?detay=`) ve `istisnalar.ts`'in eksik fatura bağlantısı (bkz. §5).
  Sınıfı bilinmeyen `/doctors/[id]` bağlantıları rota yönlendirmesine bırakılır.
- `degistirDoktorSahibi` zaten `BAYI_SAHIP_ATANAMAZ` döner (`sahiplik.itest.ts:77`). Kriter testi: tek bayilik devir
  isteğinde hiçbir satır değişmez.

### 1.6 Yeni cari (A5 — X-8-15)
- `doctors/new` ve `dealers/new` (`requireAdmin`; `yetki.test.ts` `YALNIZ_YONETICI_SAYFALARI`). `CariFormu` sınıf
  radyosunu çizmez, `sinif` prop'unu gizli `accountClass` alanıyla gönderir. `cariAc`'ın doğrulaması değişmez.
- Liste düğmesi "Yeni Doktor" / "Yeni Bayi". Formdaki gönderme düğmesi "Cariyi Aç" kalır.

### 1.7 Yeni sipariş (A6 — X-8-16)
- `AramaliSecim`: `SecimSecenegi.rozet?: string`, seçenek satırında `StatusChip`. `OrderForm`: `cariEtiketi` prop'u
  (varsayılan "Doktor"); `orders/new` "Cari" verir. `[Bayi]` başlık öneki kalkar, yerine `rozet: "Bayi"` gelir.

### 1.8 Raporlar (A7 — X-8-17, X-8-18)
- `KpiKapsami` şirket değişkeni: `{ tur: "sirket"; sinif?: AccountClass }`. `aralikta`, şirket kapsamında sınıfa göre
  süzer. Paylaşılan `ciroOku(…, { tur: "sirket" })` okuması sınıfsız kalır, sıralama ve satıcı tablosu onu kullanmaya
  devam eder. `ciroOzeti(g, { tur: "sirket", sinif }, okuma)` ile aynı satırlar, aynı `net()`: ikinci formül yok.
- `tahsilatToplamlari(araliklar, sinif?)`: `JOIN "Doctor"` + `accountClass` koşulu. Ciro formülü değildir; X-8-18 için
  "iki sınıf toplamı = Tümü" testi yazılır.
- Sayfa: `HizliSekmeler` (Tümü · Doktorlar · Bayiler; adres `raporAdresi`, `donem`/`per`/`q` korunur, Bayiler'de
  `satici` düşer). `DoktorSiralamasi`'ndan `SinifSecici` kalkar; başlık sekmeye göre. Bayiler'de hakediş kartı ve
  Satıcı Performansı çizilmez. Kırılım satırı yalnız Tümü'de.
- `rapor-listesi/suzgec.ts`: sınıf `etkinSuzgecler`'den çıkar (sekme gösterir). `bosDurum` ve Temizle sınıfı korur.
- `loading.tsx`: sekme şeridi iskeleti (`kpi.spec.ts` iskelet eşleşmesi).

## 2. Kongreler (§5.25 (k)–(r))

### 2.1 Ad, menü, uyum yüklerinin kaldırılması (K0 — K-6-2, K-6-4, K-6-6, K-6-8, K-6-13)
- `menu.ts`: "Katalog & Cari"den sonra yeni grup "Pazarlama" → `{ href: "/congress", label: "Kongreler" }`.
  `MODUL_SAYFALARI` aynı; boş grubu `gorunurGruplar` zaten düşürür. `menu.test.ts`: dört grup başlığı, modül kapalıyken
  "Pazarlama" yok.
- Metinler: sayfa başlıkları ve metadata "Kongreler" / "Kongre" / "Yeni Kongre"; tablo adları; `sozluk.ts`
  `KONGRE_*` metinleri; `denetim/olaylar.ts` ve `ozet.ts` etiketleri ("Kongre oluşturma", …; modül "Kongre").
- Kalkanlar:
  - `EtkinlikFormu`'ndan bildirim tarihi ve referans no.
  - Listedeki Bildirim sütunu, detaydaki bildirim satırları.
  - `bildirim=eksik` süzgeci ve çipi: `suzgec.ts`, `sorgu.bildirimiEksikIdler`.
  - `kural.bildirimDurumu`, `BILDIRIM_*`.
  - "4 destek" şeridi.
  - Uzmanlık beyanı kutusu (`form.ts` artık istemez; `katilimEkle` `true` yazar).
  - `YILLIK_SINIR`, `YURTDISI_SINIR`, doktor tablosundaki "Sınır aşıldı" rozeti.
- `EtkinlikVerisi` bildirim alanlarını taşımaz; uygulama kolonları yazmaz ve okumaz. Denetim `before`/`after`
  kayıtlarında da yer almazlar.
- `asilanSinirlar` yalnız kontenjan döndürür. `etkinlikGuncelle`'deki yıl ve yurt dışı yeniden denetim bloğu kalkar
  (PR #114 review düzeltmesi konusuz kalır). `katilimEkle`'nin kontenjan deseni aynıdır.
- `sonuc.ts`'ten `KONGRE_UZMANLIK_BEYANI`, `KONGRE_YILLIK_LIMIT` ve `KONGRE_YURTDISI_LIMIT` kodları kalkar.
  **Önce denetlenecek:** eski denetim kayıtlarının verisinde `asilanSinirlar: ["KONGRE_YILLIK_LIMIT"]` durabilir. Denetim
  ekranı kural kodunu `sozluk`'ten okuyorsa sözlük metni korunur, yalnız üretim kalkar (§5 açık nokta).
- Demo: `seed-demo.ts` bildirim alanlarını ve beyanı göndermez. `demo-gecmis.ts`'teki `Congress.notificationDate`
  istisnası artık yazılmayan bir kolon için olduğundan kalkar.

### 2.2 Seçicide mevcut katılımcı (K1 — K-6-11)
- Önce test: `katilimciSecenekleri(congressId)` aktif katılımı olan doktoru döndürmemeli (kırmızı); iptal edilmiş
  katılım yeniden listelenmeli.
- `sorgu.katilimciSecenekleri(congressId)`: `attendances: { none: { congressId, cancelledAt: null } }`.
- `[id]/page.tsx`: `?doktor=` aktif katılımcıysa "Bu doktor bu kongreye zaten kayıtlı" yazar; kutu ve form çizilmez.
- `katilimEkle`'deki `findFirst` → `KONGRE_AYNI_DOKTOR` zaten var. Kriter testi bunu DB hatası olmadan
  (`ENGELLENDI`) doğrular; eşzamanlı yarış için action'daki `benzersizIhlali` eşlemesi kalır.

### 2.3 Durum (K2 — K-6-10)
- `kural.ts`: `kongreDurumu({ startDate, endDate }, gun = bugun(simdi())): "yaklasan" | "devam" | "tamamlandi"`.
  `@db.Date` değerleri `bugun()` ile doğrudan karşılaştırılır (ikisi de UTC gece yarısı).
- `suzgec.ts`: `durum` (`?durum=`, kapalı liste). `sorgu.etkinlikListesi`: `durum` koşulu tarih karşılaştırmasıdır;
  saklanan alan yoktur.
- Varsayılan sıra Prisma `orderBy` ile ifade edilemez. Sayfa kimlikleri `$queryRaw` ile alınır
  (`ORDER BY ("endDate" < $bugun), CASE WHEN "endDate" >= $bugun THEN "startDate" END ASC, "startDate" DESC, id`),
  satırlar ardından `findMany` ile okunur.
- Liste ve detayda `StatusChip`. Tamamlanmış kongrede katılım eklemek **engellenmez** (`katilimEkle` duruma bakmaz;
  yeni kural kodu yok). Ekleme alanının üstünde bilgi notu durur: "Bu kongre tamamlandı; geriye dönük kayıt
  giriyorsunuz." (K-6-10, §5.25). Test: tamamlanmış kongreye katılım `BASARILI` döner ve not görünür.
- Testler: başlangıç günü bugünse "devam"; bitiş günü bugünse "devam"; bitişin ertesi günü "tamamlandi"; tek günlük
  kongre; İstanbul gece yarısı sınırı (`simdi` sahte saat).

### 2.4 Doktor bazlı görünüm (K3 — K-6-12, K-6-9)
- `sorgu.doktorBazliOzet(yil, sayfa)`: ham SQL'de aktif katılım sayısı, yurt dışı sayısı ve
  `SUM(registrationFee + accommodationFee + transportFee)`. Sıra masraf DESC, yıllık DESC, fullName, id. Sipariş,
  sevkiyat ve iade tablolarına JOIN yoktur (K-6-9).
- `sorgu.doktorKatilimlari(doctorId, yil)`: iptal edilenler dahil, o yılın katılımları (kongre adı, tarih, yurt dışı,
  gerekçe, masraf, durum).
- Sayfa: `?detay=<doctorId>` → `Panel` (`components/panel/Panel.tsx`), satır bağlantısı `data-kayit` (Doktorlar deseni).
- Test: satır toplamı = paneldeki aktif masraf toplamı; iptal edilen sayılmaz; yılın seçimi kongrenin başlangıç yılı;
  satırda ve sorguda ciro alanı yok.

### 2.5 Tek adımlı seçici (K4 — K-6-11)
- İstemci bileşeni `KatilimciSecici`: `AramaliSecim` (`ayrinti`: klinik · bölge · uzmanlık) +
  `router.replace("?doktor=…", { scroll: false })`. "Seç" düğmesi kalkar. Sayfa RSC'dir; `?doktor=` ile özet kutusu
  (seçili yılın katılım sayısı, yurt dışı sayısı, kontenjan durumu) ve form gelir. Doğrudan açılan adres aynıdır.
- e2e yardımcıları (`e2e/kongre.ts`): `doktorSec` "Seç"e basmaz; `katilimFormuDoldur` beyan kutusunu işaretlemez.

## 3. Commit sırası (her commit: kriterin test kolonu → test → kod; her biri yerelde yeşil)

1. `docs` — Paket 1 (bu spec, §5.25, kriterler, sözleşme eki notu, TRACEABILITY).
2. `A1–A3` bayiler sayfası, menü, özet ve dashboard eksik fatura satırları (X-8-10…13, X-8-19).
3. `A4–A5` bayi detayı, yönlendirmeler, yeni cari (X-8-14, X-8-15).
4. `A6` sipariş formu etiketi ve rozet (X-8-16).
5. `A7` Raporlar sekmeleri ve sınıf KPI'ları (X-8-17, X-8-18).
6. `K0` Kongreler adı, menü, uyum yüklerinin kaldırılması (K-6-2, -4, -6, -8, -13).
7. `K1 + K4` seçici: mevcut katılımcı ve tek adım (K-6-11).
8. `K2` durum (K-6-10).
9. `K3` doktor bazlı görünüm (K-6-12, K-6-9).

## 4. Planlanan test dosyaları (kriter kolonuna commit'inde eklenir)

| Kriter | Testler |
|---|---|
| X-8-10 | `menu.test.ts` · `sayfa-ozeti.test.ts` · `sayfa-ozetleri.itest.ts` · `e2e/admin/bayiler.spec.ts` (yeni) · `e2e/seller/bayiler.spec.ts` (yeni) |
| X-8-11 | `doktor-listesi/suzgec.test.ts` · `doktor-listesi/sorgu.itest.ts` · `e2e/admin/doktorlar.spec.ts` · `e2e/admin/bayiler.spec.ts` |
| X-8-12 | `doktor-listesi/sorgu.itest.ts` · `liste/sutun-listeleri.test.ts` · `e2e/admin/bayiler.spec.ts` |
| X-8-13 | `doktor/rozetler.test.ts` · `e2e/admin/bayiler.spec.ts` |
| X-8-14 | `sahiplik.itest.ts` · `e2e/admin/bayiler.spec.ts` · `e2e/admin/cari.spec.ts` |
| X-8-15 | `yetki.test.ts` · `cari.itest.ts` · `e2e/admin/cari.spec.ts` |
| X-8-16 | `e2e/admin/bayiler.spec.ts` · `e2e/operasyon/operasyon.spec.ts` |
| X-8-17 | `rapor-listesi/suzgec.test.ts` · `e2e/admin/rapor-ekrani.spec.ts` |
| X-8-18 | `reports-service.itest.ts` · `kpi-sorgulari.itest.ts` · `e2e/admin/rapor-ekrani.spec.ts` |
| K-6-10 | `kongre/kural.test.ts` · `kongre/suzgec.test.ts` (yeni) · `kongre/kongre.itest.ts` · `e2e/admin/kongre.spec.ts` |
| K-6-11 | `kongre/kongre.itest.ts` · `e2e/admin/kongre.spec.ts` |
| K-6-12 | `kongre/kongre.itest.ts` · `e2e/admin/kongre.spec.ts` |
| K-6-13 | `sozluk.test.ts` (yeni) · `denetim/olaylar.test.ts` · `e2e/admin/kongre.spec.ts` · `e2e/operasyon/kongre.spec.ts` |

Mevcut testlerden değişecekler: `operasyon.spec.ts:113` (`/doctors` satır sayısı artık yalnız `DOKTOR`),
`doktorlar.spec.ts` sekme ve "Toplam cari" beklentileri, `cari.spec.ts` / `denetim.spec.ts` bayi açılışı
(`/dealers/new`), kongre e2e'lerinin 4 destek / beyan / sınır beklentileri, `kongre.itest.ts`'in sınır ve bildirim
testleri, `kural.test.ts` `bildirimDurumu` ve sınır testleri.

## 5. Açık noktalar (uygularken karar gerektirirse sorulur)

- ~~Dashboard eksik fatura sayısı~~ → **karara bağlandı (01.12.2026, §5.25 (g2), X-8-19):** `istisnalar.ts` sınıf başına
  iki satır üretir (`/doctors?fatura=eksik`, `/dealers?fatura=eksik`), sayı sıfırsa satır çizilmez. Commit 2'de
  (A1–A3) yapılır; test `istisnalar` itest'i ve `e2e/admin/dashboard.spec.ts`.
- **Eski denetim kayıtlarındaki sınır kodları:** sözlük metni gösterimde gerekiyorsa korunur (yalnız üretim kalkar).
- **Bildirim alanlarındaki mevcut değerler:** kolonlar şemada durur; demo dışı veri yok (canlı yok). Değerler
  silinmez, yalnız okunmaz.

## 6. Doğrulama

`lint` · `typecheck` · `test` · `test:integration` · `test:e2e` (yerel, `medikal_test`) · `npm run izlenebilirlik`
(TESTSIZ 0'a döner). Sonra `localhost:3000`'de yönetici ve operasyon hesaplarıyla Doktorlar, Bayiler, Raporlar
sekmeleri, Kongreler listesi, durum ve doktor bazlı panel gezilir. Push ve PR'dan önce kullanıcıya sorulur.
`docker-compose.yml` commit edilmez.
