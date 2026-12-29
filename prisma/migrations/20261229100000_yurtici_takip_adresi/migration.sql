-- D-3: Yurtiçi Kargo'nun takip adresi mevcut kurulumlara da gelir (yeni kurulumda referans seed yazar).
-- Yalnız boş alan doldurulur; elle girilmiş adrese dokunulmaz.
UPDATE "Carrier"
SET "trackingUrlTemplate" = 'https://www.yurticikargo.com/tr/online-servisler/gonderi-sorgula?code={takip_no}'
WHERE "name" = 'Yurtiçi Kargo' AND "trackingUrlTemplate" IS NULL;
