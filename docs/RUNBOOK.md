# İşletim kılavuzu

Kurulum ve işletim adımları. Karar üretmez; politika `KARARLAR.md` §1.6'dadır.

## 1. Yedek

### 1.1 Elle yedek

```sh
DATABASE_URL="postgresql://KULLANICI:PAROLA@SUNUCU:PORT/VERITABANI" npm run backup
```

- Çıktı: `backups/backup-YYYY-MM-DD-HH-mm.dump` (`pg_dump` custom biçimi; `backups/` git'e girmez).
- Host'ta `pg_dump` yoksa `PG_CONTAINER` (varsayılan `medikal_postgres`) içindeki araç kullanılır.
  Bağlantı `PG*` ortam değişkenleriyle verilir; parola süreç listesinde görünmez.
- Her migration'dan **önce** elle alınır ve alındığı doğrulanır (§1.6(4)).

### 1.2 Geri yükleme testi (üç ayda bir, §1.6(3))

`pg_restore --list` yeterli değildir: yedek **ayrı bir veritabanına** yüklenir ve satır sayıları karşılaştırılır.

```sh
docker exec medikal_postgres psql -U medikal -d medikal_dev -c "CREATE DATABASE medikal_restore_test OWNER medikal;"
docker exec -i medikal_postgres pg_restore -U medikal -d medikal_restore_test --no-owner --exit-on-error < backups/DOSYA.dump
```

Kaynakta ve geri yüklenen veritabanında tablo başına satır sayısı:

```sql
SELECT table_name, (xpath('/row/c/text()', query_to_xml(format('select count(*) c from %I.%I', table_schema, table_name), false, true, '')))[1]::text AS satir
FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name;
```

İki çıktı aynı olmalıdır (yedekten sonra yazım yoksa). Sonra geçici veritabanı silinir:
`DROP DATABASE medikal_restore_test;`

Her test aşağıdaki tabloya yazılır:

| Tarih | Yedek dosyası | Tablo / satır | Sonuç | Yapan |
|---|---|---|---|---|
| 26.12.2026 | yerel geliştirme veritabanı yedeği | 37 / 202 | Aynı | geliştirme (yerel; canlı testi değildir) |

### 1.3 Günlük çalıştırma, şifreleme, ayrı konum, saklama — **sunucuda henüz kurulu değil**

Şifreleme, kopyalama ve saklamayı `npm run backup` yapar; zamanlama, anahtar ve uyarı sunucuda elle kurulur. Sunucuda
`pg_dump`/`pg_restore` (sunucu sürümüyle aynı ya da yeni), `age` ve `rclone` bulunmalıdır.

1. **Zamanlama:** sunucuda günlük `cron` (ör. `0 2 * * * cd /uygulama && npm run backup >> /var/log/medikal-yedek.log 2>&1`).
2. **Şifreleme:** anahtar çifti **sunucu dışında** üretilir (`age-keygen -o anahtar.txt`). Açık anahtar (`age1…`) sunucuda
   `YEDEK_ACIK_ANAHTAR`'a yazılır. **Özel anahtar sunucuda ve yedekle aynı yerde durmaz** (§1.6(3)); iki ayrı kişide iki
   kopyası saklanır. Kaybolursa yedekler açılamaz.
3. **Ayrı konum:** şifreli dosya sunucudan ayrı fiziksel konuma, **Türkiye içine** kopyalanır (§1.6(1)).
   Hedef `rclone config` ile tanımlanır ve `YEDEK_HEDEF`'e yazılır (ör. `uzak:medikal-yedek`). Kopya geri okunup
   karşılaştırılır. `YEDEK_ACIK_ANAHTAR` ve `YEDEK_HEDEF` birlikte verilir; yalnız biri doluysa betik hata verir.
4. **Saklama:** günlük 14 gün + haftalık 8 hafta + aylık 12 ay (§1.6(3)). Süresi dolan şifreli kopya, yeni kopya doğrulandıktan sonra
   uzakta ve `backups/` içinde silinir; adı `backup-….dump.age` olmayan dosyaya dokunulmaz. İlk çalıştırmadan önce
   `npm run backup -- --kuru` ile silinecekler görülür. Yedek alınmamış gün sayılmaz.
5. **Yapılandırma:** `.env` (parolalar hariç tutulamıyorsa şifreli), `docker-compose` dosyası ve `Caddyfile` yedeğe girer.
6. **Uyarı:** `npm run backup` sıfır dışı çıkarsa bildirim gönderilir (§1.6(7)).

### 1.4 Şifreli yedekten geri yükleme

Özel anahtarın bulunduğu makinede (sunucuda değil):

```sh
rclone copy uzak:medikal-yedek/backup-YYYY-AA-GG-SS-DD.dump.age .
age --decrypt --identity anahtar.txt --output geri.dump backup-YYYY-AA-GG-SS-DD.dump.age
```

`geri.dump` §1.2'deki gibi boş bir veritabanına yüklenir ve satır sayıları karşılaştırılır; iş bitince silinir.

29.12.2026'da yerelde, geçici konteynerde denendi (test veritabanı, uzak hedef yerine yerel klasör): şifreleme, kopya
karşılaştırması, saklama ve hatalı ayarda durma çalıştı; şifreli dosya açılıp arşivi okundu. Gerçek uzak hedef ve sunucu
**denenmedi**.

## 2. Dağıtım (`docker-compose.demo.yml`)

Bu dosya **demo** kurulumudur; canlı kurulum değildir (imaj geliştirme bağımlılıkları taşır).

### 2.1 Kurulum

1. `.env` (`.env.demo.example`'dan): `POSTGRES_PASSWORD`, `DOMAIN`, demo parolaları.
2. `docker compose -f docker-compose.demo.yml up -d --build`
3. `migrate` servisi bekleyen migration'ları uygular; `app` başlarken `docker/entrypoint.sh` aynı komutu yeniden
   çalıştırır (ikincisi boş geçer). Bunu demo dosyasındaki `OTOMATIK_MIGRATION=evet` sağlar. Coolify demosunda aynı
   ayar **dağıtımdan önce** elle girilir; yoksa bekleyen migration varken uygulama açılmaz.

### 2.2 Sunucu kontrol listesi (sunucuda doğrulanacak)

- [ ] 80 ve 443'ü hangi süreç tutuyor? (`ss -ltnp | grep -E ':(80|443) '`)
- [ ] Depodaki compose dosyasında **hiçbir serviste port eşlemesi yok**. Caddy dışarıdan erişilecekse `80:80` ve
      `443:443` eşlemesi ya da önündeki vekilin Caddy ağına bağlanması gerekir.
- [ ] TLS nerede sonlanıyor (Caddy mi, sunucudaki başka bir vekil mi)?
- [ ] Caddy sertifika alabiliyor mu? (alan adı sunucuya bakmalı; 80/443 erişilebilir olmalı; `docker compose logs caddy`)
- [ ] Caddy'nin önünde ikinci bir vekil varsa denetim kaydındaki IP **yanlış** yazılır (ADR-011 en sağdaki
      `x-forwarded-for`'u okur; X-18 (8)). Bu durumda kurulum yeniden değerlendirilir.
- [ ] PostgreSQL portu dışarıya açık değil (`docker compose ps` çıktısında postgres için host portu olmamalı).

### 2.3 Yerelde doğrulananlar (26.12.2026, `next start` + Caddy `tls internal`, test veritabanı)

| Denetim | Sonuç |
|---|---|
| Oturum çerezi | `Secure`, `HttpOnly`, `SameSite=Lax` |
| Server action, yabancı `Origin` | Reddedildi (500, "Aborting the action") |
| Server action, doğru köken | Kabul edildi |
| Denetim IP'si, istemci sahte `X-Forwarded-For` gönderirken | Caddy'nin gördüğü adres yazıldı, sahte değer yazılmadı |
| PostgreSQL portu | Compose dosyasında eşleme yok |

Sunucu tarafı (yukarıdaki liste) **doğrulanmadı**.

### 2.4 Canlıda güncelleme ve geri dönüş

Canlıda `OTOMATIK_MIGRATION` **verilmez**: şema güncel değilse ya da veritabanına ulaşılamazsa uygulama açılmaz, nedeni
günlüğe yazılır. Güncelleme kısa kesinti ister.

1. Uygulamayı durdur.
2. Yeni sürümün kodunda, `DATABASE_URL` canlıyı gösterirken `npm run guncelle` çalıştır. Önce yedek alınır ve
   doğrulanır; yedek başarısızsa migration uygulanmaz.
3. Yeni sürümü başlat; günlükte `Database schema is up to date!` görülmeli.

**Geri dönüş:** uygulanmış migration geri sarılmaz. Uygulamayı durdur, 2. adımda alınan yedeği boş bir veritabanına
yükle (§1.2; şifreliyse §1.4), eski sürümü bu veritabanıyla başlat. Güncellemeden sonra girilen kayıtlar kaybolur.

29.12.2026'da yerelde gerçek imajla denendi: ayar yok + eksik şema → açılmadı, tablo oluşmadı; ayar yok + güncel şema →
açıldı; `evet` + eksik şema → uygulandı ve açıldı; veritabanı yok → açılmadı.

## 3. Cari takibini sonradan açma

Cari takibi kapalı teslim edilir (`src/lib/policy.ts`, `modules.receivables: false` — KARARLAR §5.26). Kapalıyken
sevkiyat ve iade cari hareket yazmayı sürdürür, tahsilat girilmez; bu yüzden sistemdeki bakiye gerçek bakiye değildir.
**Aşağıdaki adımlar bitmeden modül canlıda açılmaz.** Adımlar henüz gerçek veriyle denenmedi.

1. Açılış gününü belirle. O gün sevkiyat, iade ve sipariş girişini durdur ve yedek al (§1.1).
2. Yedeği ayrı bir veritabanına geri yükle (§1.2). Bu kopyada anahtarı `true` yapıp uygulamayı çalıştır.
3. Kopyada cari listesinden her carinin sistem bakiyesini ve yönünü al.
4. Her cari için gerçek bakiyeyi muhasebeden al ve farkı bul: gerçek bakiye − sistem bakiyesi (borç artı, alacak eksi).
5. Farkı içe aktarım dosyasına yaz: artı fark `BORC`, eksi fark `ALACAK`, tutar her zaman artı. Farkı sıfır olan cari
   dosyaya girmez. Carinin çevrilmemiş açılış hareketi varsa önce cari detayından ters kayıtla çevrilir.
6. Dosyayı kopyada "Açılış bakiyesi" türüyle yükle. Her carinin bakiyesi gerçek bakiyeyle kuruşu kuruşuna aynı olmalı;
   değilse canlıya geçme.
7. Kopyada kayıtlı kredi limitlerini ve vadesi geçmiş borç uyarılarını gözden geçir; ikisi de açılışla yeniden çalışır.
8. Canlıda anahtarı `true` yap, dağıt, kullanıcılar girmeden aynı dosyayı yükle ve 6. adımdaki karşılaştırmayı tekrarla.
   Açılış partisi geri alınmaz; düzeltme ters kayıtla yapılır.
