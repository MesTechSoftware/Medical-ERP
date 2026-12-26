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

### 1.3 Günlük çalıştırma, şifreleme, ayrı konum, saklama — **henüz kurulu değil**

Aşağıdakiler sunucuda elle kurulur; depoda betiği yoktur.

1. **Zamanlama:** sunucuda günlük `cron` (ör. `0 2 * * * cd /uygulama && npm run backup >> /var/log/medikal-yedek.log 2>&1`).
2. **Şifreleme:** yedek dosyası sunucudan çıkmadan önce açık anahtarla şifrelenir (`age -r <açık anahtar>` ya da
   `gpg --encrypt`). **Özel anahtar sunucuda ve yedekle aynı yerde durmaz** (§1.6(3)).
3. **Ayrı konum:** şifreli dosya sunucudan ayrı fiziksel konuma, **Türkiye içine** kopyalanır (§1.6(1)).
4. **Saklama:** günlük 14 gün + haftalık 8 hafta + aylık 12 ay (§1.6(3)). Süresi dolan kopya silinir.
5. **Yapılandırma:** `.env` (parolalar hariç tutulamıyorsa şifreli), `docker-compose` dosyası ve `Caddyfile` yedeğe girer.
6. **Uyarı:** `npm run backup` sıfır dışı çıkarsa bildirim gönderilir (§1.6(7)).
