# Aşama 1 kontrol raporu — canlıya hazırlık

Tarih: 28.12.2026. Bu belge durum raporudur, karar üretmez.

## 1. Sürüm ve dal

| | |
|---|---|
| Başlangıç | `f602b45` (`main`; `origin/main` ile aynı, ilerlememiş) |
| Dal | `asama1/canliya-hazirlik` |
| Son kod commit'i | K3 geri alma commit'i (rapor güncellemesi onun üstünde) |
| Push / birleştirme | Yapılmadı |
| Dokunulmayan yerel dosyalar | `docker-compose.yml`, `ERP_ANALIZ_PAKETI.md` |

## 2. Maddeler

| Madde | İlk bulgu | Karar | Yapılan | Dosyalar | Testler | Son durum |
|---|---|---|---|---|---|---|
| A1 numune | Doğru | A-2 eki 26.12 | Siparişte ürün başına 2, doktor başına ayda 5; aşan `BEDELSIZ_ONAYI` (yeni kural kodu yok); doktor kilidi altında | `numune-siniri.ts`, `siparis-giris.ts`, `policy.ts`, `sozluk.ts` | `numune-siniri.itest.ts` (8: sınır, ay, iptal/teklif/kapatma, bayi, yetki, eşzamanlılık) | Bitti |
| A2 kullanılabilir stok | Doğru | §(9) eki (13. madde) | Tek fonksiyon; sipariş formunda `Kullanılabilir: N` ya da eksik adet; yalnız bilgi | `kullanilabilir-stok.ts`, `siparis-giris.ts`, `OrderForm.tsx`, `stok-durumu.ts` | `kullanilabilir-stok.itest.ts` (5). Yetkisiz erişim testi **yok**: yeni erişim yüzeyi açılmadı | Bitti |
| A3 iskonto tavanı | Doğru (mekanizma var, değer boş) | A-10 eki bekliyor | — | — | — | **Bekliyor (K2 onaysız)** |
| A4 rol dalları | Kısmen (bugün sızıntı yok) | D-2 | `kapsamliDoktorlariGetir`, `siparisAc`, `getSellerReports` kapsamlı `switch`; davranış aynı | `doctor.ts`, `siparis-giris.ts`, `reports-service.ts`, `roles.ts` | `rol-kapsami.itest.ts` (3) | Bitti |
| A5 numune raporu | Doğru | K6, X-13 §(4) | `/reports/numune` ve `/my-report/numune`; adet raporu, dışa aktarım yok | `numune-raporu.ts`, `NumuneRaporu.tsx`, `sayilan-belgeler.ts` | `numune-raporu.itest.ts` (7). Sayfa guard'ı için uçtan uca test yok | Bitti |
| A6 yedek | Doğru | §1.6(3) | Konteynerde iç port, parola argümanda değil, `which`/`sh` kaldırıldı; gerçek geri yükleme denendi | `scripts/backup.ts`, `yedek-baglanti.ts`, `docs/RUNBOOK.md` | `yedek-baglanti.test.ts` (4) | **Kısmen**: §5'e bakın |
| A7 dağıtım | Kısmen | K-9, X-18 (8) | Yerelde Caddy arkasında doğrulama; sunucu kontrol listesi | `docs/RUNBOOK.md` | Elle deneme (RUNBOOK §2.3) | **Sunucu kısmı doğrulanmadı** |
| A8 satır sonu | Doğru | — | `.gitattributes` yalnız `docs/TRACEABILITY.md` | `.gitattributes` | `izlenebilirlik.test.ts` yeşil | Bitti |
| A9 belgeler | Doğru | — | ADR listesi, tarihler, durum başlıkları | `AGENTS.md`, `PROJE_DURUMU.md`, `YOL_HARITASI.md` | — | Bitti. `PROJE_DURUMU.md` gövdesi yeniden ölçülmedi |
| K3 kongre kapatma | — | §5.24 (g) (değişmedi) | Uygulandı, sonra ürün sahibi isteğiyle **tamamen geri alındı**; modül açık | — | Açık modülün uçtan uca testleri 13/13 | **Yapılmayacak** |
| ADIM 4 saha tasarımı | — | — | Yalnız tasarım | `docs/SAHA_MODULU_TASARIM.md` | — | Bitti |

### A6 — politikayla (§1.6(3)) kalan farklar

Zamanlama, şifreleme, sunucudan ayrı konum, saklama (14 gün + 8 hafta + 12 ay), yedek hatası uyarısı ve yapılandırma
yedeği **kurulu değil**; adımları RUNBOOK §1.3'te. Üç ayda bir geri dönüş testinin ilk kaydı yerel veriyle
düşüldü (37 tablo, 202 satır, aynı); **canlı yedekle tatbikat yapılmadı**.

## 3. Testler

| Kapı | Önce (yerel, `f602b45`) | Sonra (yerel) | CI `f602b45` (koşu 47067314062) |
|---|---|---|---|
| typecheck, lint | geçti | geçti | yeşil |
| birim | 648 geçti, 1 kaldı (CRLF) | 653 geçti, 0 kaldı | 649 geçti |
| entegrasyon | 546 geçti | 569 geçti | 546 geçti |
| uçtan uca | **çalıştırılmadı** | aşağıda; sonunda düşen yok | 370 geçti, 5 atlandı |
| `next build` | — | başarılı | — |

- Uçtan uca testler 28.12'de ürün sahibi onayıyla `localhost:5433/medikal_test` üzerinde **parça parça** koştu
  (bellek yetmediği için tek koşu durduruldu). Her parça giriş hazırlığı adımlarını da sayar, toplamlar CI ile
  birebir karşılaştırılmaz:

  | Parça | Sonuç |
  |---|---|
  | yönetici | 206 geçti, 2 düştü; ikisi (`csrf`, `denetim-ekrani`) tek başına yeniden koşunca geçti |
  | satıcı + operasyon + misafir | 66 geçti |
  | telefon (iPhone / Android) | 34 + 34 geçti, 1 + 1 atlandı |
  | tablet (iPad) | 32 geçti, 3 atlandı |
  | kongre ekranları (modül açık) | 13 geçti |

- Yerelde görülen ortam sorunu: Windows'ta test sunucusu zorla kapanınca `.next/dev` önbelleği bozulup sonraki
  koşuda her sayfa 404 dönüyor. Koşudan önce klasörü silmek çözüyor. Linux CI'da denenmedi.
- Dal push edilmediği için **bu dalın CI sonucu yoktur**.
- Bir koşuda `tasarim.test.ts` (`100vh`) zaman aşımına benzer biçimde bir kez düştü (5,7 sn), sonraki koşularda geçti.
- Test sunucuları `localhost:5433` (`medikal_itest`, `medikal_test`). `medikal_test`'e bekleyen bir migration
  `migrate deploy` ile uygulandı. Geliştirme veritabanında yalnız okuma ve yedek alma yapıldı; geri yükleme için
  açılan geçici `medikal_restore_test` silindi.

## 4. Yanlış ya da eksik çıkan noktalar

- **A4:** "her şeyi gösterir" bugün için doğru değil; üç rolde sızıntı yok, risk yeni rol eklenince doğar.
- **A7:** "port eşlemesi yok" doğru; PostgreSQL için istenen durum bu, Caddy için ise erişilemezlik demek.
- **Destek sınırını kaldıran madde** §5.25 **(l)**'dir; (q) sözleşme eki metnidir.
- **§3.5** "saha modülü" ifadesini taşımaz; "mobil uygulama" ve "saha bildirimi (A-4)" sayılıdır.

## 5. Yapılmayanlar, riskler, açık sorular

### 5.1 Kongre modülü

`modules.congress = true`: modül **bütün kurulumlarda açıktır** (§5.24 (g)). `SOZLESME_EKI.md` 9. madde ve
`YOL_HARITASI.md` §5.2, müşterinin hukuk danışmanının yazılı görüşü dosyada değilse canlıda kapatılmasını ister;
bu koşul açık durmaktadır.

### 5.2 Mevzuat riski — Tıbbi Cihaz Satış, Reklam ve Tanıtım Yönetmeliği m.21

Resmî konsolide metin (mevzuat.gov.tr, `MevzuatMetin/yonetmelik/7.5.19666.pdf`) okundu. m.21(2)(b)
(Değişik: RG-25/7/2015-29425): *"Bir personel aynı yıl içerisinde toplam dört kez bu destekten yararlanabilir; bu
dört desteğin sadece iki tanesi, aynı satış merkezi tarafından sağlanabilir ve sadece iki tanesi yurt dışında
yapılan toplantılarda kullanılabilir."*

- Toplam dört destek **bütün firmalar genelindedir**; sistem yalnız kendi kayıtlarını bilir, diğer firmaların
  desteğini göremez.
- Konuşmacı ya da yazılı/sözlü bildiri sunan araştırmacı olarak katılım sayıya girmez; Bakanlıkça düzenlenen ya
  da desteklenen toplantılarda sayı sınırı uygulanmaz (2/b). Sistemde bu ayrımın alanı yoktur.
- Destek kişiye değil toplantıyı düzenleyen organizasyona yapılır (2/c). Sistem ödemenin alıcısını tutmaz.
- Tatil beldesi tarih yasağı (5): deniz kenarında 15 Haziran–15 Eylül, kayak merkezinde 1 Aralık–1 Mart; her
  toplantısı farklı ülkede yapılan uluslararası toplantılar ve Bakanlık toplantıları hariç. Sistem denetlemez.
- Uzmanlık/görev alanı şartı (2/a): arayüzden kalktı, kayda `true` yazılıyor; kimse beyan etmediği hâlde beyan
  edilmiş görünüyor.
- Yıllık ve yurt dışı sınırları sistem izlemiyor (§5.25 (l)); sorumluluk sözleşme ekiyle müşteridedir (§5.25 (q)).

**Ek taslağı (uygulanmadı) — K-6 §(7) / KARARLAR §1.7:**

> **✅ Ek (tarih · ürün sahibi kararı) — bildirim süresi güncel metne göre.** §1.7'deki "md. 21/6 — toplantıdan en az
> on beş gün önce bildirim" bulgusu eskimiştir: (6) mülgadır (RG-26/5/2023-32202). Güncel m.21(7): satış merkezi,
> desteklediği toplantıyı **toplantının düzenlendiği tarihten itibaren en geç otuz gün içinde** Kurum kılavuzuna
> uygun bildirir ve bilgi, belgeleri **en az iki yıl** saklar. Sistem bildirim göndermez ve uyarı göstermez
> (§5.25 (l)) — bu hüküm değişmez.

### 5.3 Diğer açıklar ve riskler

- Numune sınırı yalnız sipariş açılırken denetlenir; ay, kayıt anına göredir.
- Kullanılabilir stok bilgidir; iki satıcı aynı stoğa sipariş girebilir.
- `entrypoint.sh` migration'ı kendiliğinden uygular; canlıda bu imaj kullanılırsa §1.6(4) ile çelişir.

### 5.4 Canlıya geçiş listesi (`YOL_HARITASI.md`)

| | Konu | Durum |
|---|---|---|
| G-1 | İlk müşterinin personeliyle UAT | Yapılmadı (`docs/UAT.md` yok) |
| G-2 | Veri devri | Yapılmadı (içe aktarım ekranı var) |
| G-3 | TLS/HTTPS | Yerelde denendi; sunucuda doğrulanmadı |
| G-4 | Secret yönetimi | Doğrulanamadı (sunucu görülmedi) |
| G-5 | Gerçek yedekle geri yükleme tatbikatı | Yalnız yerel veriyle |
| G-6 | `RUNBOOK.md` gerçek ortamda deneme | Belge yazıldı; deneme yapılmadı |
| G-7 | KVKK paketi | Yapılmadı |
| G-8 | Paralel çalışma (4–8 hafta) | Başlamadı |

### 5.5 Sorular

1. K2: %10 tavanı onaylanacak mı? Tavan, **doktorun kendi fiyat listesi ve barem fiyatına göre** ölçülür
   (`cozumleBirimFiyat(doktorId)`); varsayılan listeye göre değil. A-10 ek taslağı: *"`pricing.iskontoTavani` = 10.
   İskonto, satırın doktorun atanmış fiyat listesinden ve miktar baremine göre çözülen liste fiyatına göre ölçülür.
   Aşan bedelli satır `ISKONTO_TAVANI` onayı ister. Bütün kurulumlara uygulanır."*
2. §5.2 bildirim eki yazılsın mı?

## 6. Canlıya çıkış kararı: **HAZIR DEĞİL**

- CI bu dalda koşmadı.
- Kongre modülü açık; hukuk danışmanı görüşü dosyada mı, doğrulanmadı.
- Otomatik, şifreli, ayrı konuma yedek ve saklama kurulu değil (§1.6(3)).
- Sunucu, TLS ve port durumu doğrulanmadı; demo compose dosyası canlı kurulum değildir.
- G-1…G-8'in hiçbiri tamamlanmadı.
