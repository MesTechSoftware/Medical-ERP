# Bayi görünümü ve kongre kütüğü — tasarım spec'i (30.11.2026)

> **Belge sınıfı: plan (YOL_HARITASI §7.1-A) — karar üretmez.** Kararlar `KARARLAR.md` §5.24'tedir (X-8 eki (a)–(f),
> K-6 eki (g)–(n), X-18 eki); kriterler `KABUL_KRITERLERI.md` X-8-5…9, K-6-1 (güncellendi), K-6-2…9.
> Kongre kısmı **ilk sürümdür**; ürün sahibi gördükten sonra revize edilecektir — revizyon gelmeden ek özellik yoktur.

## 1. Bayi görünümü (şema değişikliği yok)

### 1.1 Ortak sınıf tanımı
- Cariler'deki sınıf tipi (`"DOKTOR" | "BAYI" | null`), adres çözümü (`?sinif=`, mevcut `secenek`) ve etiket
  ("Sınıf: Doktor" / "Sınıf: Bayi") dört ekranın paylaştığı tek modüle taşınır (ör. `src/lib/liste/sinif.ts`).
  Cariler davranışı ve testleri değişmez.

### 1.2 Siparişler (`/orders`)
- Süzgeç paneline **Sınıf** (Tümü / Doktorlar / Bayiler); sorguda `doctor: { accountClass }`.
- Satıcı süzgecinden "Satıcısız (bayi)" kalkar. `suzgecCoz`: `satici=yok` → `sinif=BAYI` (§5.24 (b)).
- `sinif=BAYI` iken satıcı süzgeci pasif (seçili satıcı yok sayılır, çip çizilmez).
- Etkin süzgeç çipi, `bosDurum`, sekme sayıları süzgeci izler.
- Satıcının **Siparişlerim** ekranı değişmez; adresteki `sinif` yok sayılır.

### 1.3 Tahsilatlar (`/collections`)
- Süzgeç paneline **Sınıf**; `tahsilatKosulu`'na `doctor: { accountClass }`. Özet toplamlar aynı `where`'den gelir.

### 1.4 Raporlar (`/reports`)
- `RaporSuzgeci`'ne `sinif`; `raporAdresi`, `korunanlar`, `etkinSuzgecler`, `bosDurum` güncellenir.
  `/my-report` yolunda `sinif` yok sayılır ve UI'da gösterilmez.
- **Sahipsiz:** `sellerId === null && accountClass === "DOKTOR"` (§5.24 (d)). `DoctorReport`'a `accountClass`.
- **Sınıf içi sıra (§5.24 (c)):** `sinif` varsa önce sınıfa süz → sıra ve `cubukOranlari` bu listeden → sonra
  satıcı ve arama süzgeci. Sınıf yoksa bugünkü Ü-27 §4 davranışı.
- `sinif=BAYI` iken satıcı süzgeci pasif.
- **Ciro kırılımı (§5.24 (e)):** "Dönem Cirosu" kartında ikincil satır `Doktor ₺… · Bayi ₺… (%…)`. Parçalar KPI ile aynı
  okumadan (`ciroOku`) hesaplanır; ikinci ciro formülü yoktur. Yüzde X-5'e uygun mevcut oran yardımcısıyla
  (`src/lib/kpi/olcek.ts`); `.div` ve `Number()` yok.

## 2. Kongre kütüğü — ilk sürüm

### 2.1 Modül
- `policy.modules.congress = true` (§5.24 (g)). Okuma yalnız `modulAcikMi("congress")`.
- Canlıya geçiş kontrol listesi maddesi: `YOL_HARITASI.md` §5.2.

### 2.2 Şema (modül tarafı; FK yönü modül → çekirdek)
- **`Congress`** (K-6 `Kongre`): `name`, `startDate`, `endDate` (`@db.Date`), `location`, `isAbroad` (NOT NULL),
  `specialty?`, `quota?`, `notificationDate?` (`@db.Date`), `notificationRef?` (doğrulanmaz), `createdById`,
  `createdAt`, `updatedAt`. CHECK: `endDate >= startDate`, `quota > 0`.
- **`CongressAttendance`** (K-6 `KongreKatilim`): `congressId`, `doctorId`, `registrationFee` / `accommodationFee` /
  `transportFee` (Decimal, CHECK ≥ 0), `reason`, `specialtyDeclared`, `limitOverrideReason?`, `createdById`,
  `createdAt`, `cancelledAt?` / `cancelledById?` / `cancelReason?`.
- Kısmi tekil indeks `(congressId, doctorId) WHERE cancelledAt IS NULL`. Prisma 7.8'in şemada ifade edip edemediği
  önce doğrulanır; edemiyorsa ham SQL + drift denemesi; o da olmazsa kural serviste denetlenir (sonuç raporlanır).
- Tek çekirdek dokunuşu: `AuditModule` enum'una `KONGRE` (§5.24 X-18 eki). `Doctor`'a ve öbür çekirdek tablolara
  kolon yok. Saklanan sayaç/bakiye yok. Silme yok.
- Migration: `20261130000000_kongre_kutugu`.

### 2.3 Servis — `src/lib/kongre/`
- `destekSayilari(doctorId, yil, tx)` — başlangıç yılı `yil` olan etkinliklerdeki iptal edilmemiş katılım sayısı ve
  yurt dışı olanları. Katılım eklenirken `yil` **etkinliğin başlangıç yılıdır** (Aralık'ta girilen Ocak toplantısı yeni
  yıla sayılır); "bu yıl" yalnız doktor bazlı görünümün varsayılanıdır, `simdi()`'den İstanbul gününe göre.
- `katilimEkle(...)` — sıra: aktif `DOKTOR` (değilse `KONGRE_YALNIZ_DOKTOR` / `DOKTOR_PASIF`) → uzmanlık beyanı →
  kontenjan / yıllık / yurt dışı sınırı. Sınır aşımında `OPERASYON` → `ENGELLENDI`, `YONETICI` → `limitOverrideReason`
  zorunlu ve kayıt (§5.24 (j)). Katılım + denetim aynı transaction; `FOR UPDATE` yok (§5.24 (k)).
- `katilimIptal(...)` — gerekçe zorunlu; denetim aynı transaction.
- `bildirimDurumu(congress)` — boş → "Bildirim girilmedi"; `startDate − notificationDate < 15` gün → "Bildirim 15 günden
  geç"; yalnız bilgi.
- Kural kodları `sonuc.ts` / `sozluk.ts` deseninde: `KONGRE_YALNIZ_DOKTOR`, `KONGRE_YILLIK_LIMIT`,
  `KONGRE_YURTDISI_LIMIT`, `KONGRE_KONTENJAN` (+ beyan için uygun kod).
- Denetim olayları (`KONGRE` modülü): `CONGRESS_CREATE`, `CONGRESS_UPDATE`, `CONGRESS_ATTENDANCE_CREATE`,
  `CONGRESS_ATTENDANCE_CANCEL`.

### 2.4 Ekranlar — `src/app/(admin)/congress/`
- Her sayfa ve action: modül kapalı → `notFound()` / fail-closed; `SATICI` → açık `notFound()` (`requireStaff()`
  yönlendirdiği için tek başına yetmez).
- **`/congress` — Etkinlikler:** Ad · Tarih · Yer · Yurt içi/dışı · Katılımcı (aktif/kontenjan) · Toplam masraf
  (etkinlik bazında) · Bildirim rozeti. Süzgeç: yıl, yurt içi/dışı, bildirimi eksik. "Yeni Etkinlik".
- **`/congress?gorunum=doktor` — Doktor bazlı:** Doktor · seçili yıl destek sayısı · yurt dışı destek sayısı; 2'yi aşan
  satır uyarı rozetli. **Tutar sütunu yok** (§5.24 (l)).
- **`/congress/[id]`:** etkinlik bilgileri (düzenle), bildirim tarihi + referans + rozet; katılımcı tablosu (doktor,
  kayıt, konaklama, ulaşım, toplam, gerekçe, kaydeden, durum, iptal). "Katılımcı Ekle": seçicide yalnız ad, klinik,
  uzmanlık, bölge; seçimden sonra "{etkinlik yılı} yılında firmanızdan X destek (yurt dışı Y). Yönetmelik sınırı: 2 / 2." Sabit metin:
  "Yönetmeliğe göre bir sağlık meslek mensubu yılda tüm firmalardan toplam 4 destek alabilir; diğer firmaların verdiği
  destekler bu sistemde görünmez." Uzmanlık beyanı onay kutusu zorunlu; aşımda uyarı, `YONETICI`'de "Aşım gerekçesi".
- **Menü:** "Operasyon" grubunun sonunda "Bilimsel Toplantılar" (`CalendarDays`); modül süzgeci `gorunurGruplar`
  içinde `modulAcikMi` ile; `YALNIZ_YONETICI`'de değil.
- **Dashboard:** kongre ilk sürümde dashboard'a girmez — sayfa özeti yoktur (`MODUL_SAYFALARI` istisnası), olayları
  aktivite akışının dışındadır (`AKIS_DISI`); denetim ekranında görünürler (§5.24 (n)).
- **Satıcı:** yönetim kabuğunun layout'u (`requireStaff`) satıcıyı kendi ana sayfasına yönlendirir — öbür yönetim
  ekranlarıyla aynı; sayfa ve action guard'ı (`kongreOturumu`) ayrıca bulunamadı döner. *§5.24 (m) "404" der; fark
  ürün sahibine açık madde olarak bildirildi.*

### 2.5 Yapılmayanlar (§5.24 (h), (l), (n))
Pazarlama bütçesi · doktor başına tutar/masraf toplamı · doktor kartında kongre alanı · ciroyla birleşen görünüm ·
öneri/otomatik atama · onay bloğu · `FOR UPDATE` · TİTCK'ya gönderim · dosya eki · masraf onay akışı · dışa aktarım ·
satıcı erişimi · "uyumlu / sizi korur" metni.

### 2.6 Demo verisi
- `seed-demo.ts`: 3–4 etkinlik (biri yurt dışı; biri 10 gün sonra başlayan, bildirimi boş; biri bildirimi zamanında);
  bu yıl 2 destek almış bir doktor; yurt dışında 2 destek almış bir doktor.
- Bayi kırılımı için mevcut bayilere güncel ve geçmiş dönemde sipariş/sevk/tahsilat (`demo-gecmis-koruma.ts` korunur).
