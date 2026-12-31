-- A-10-6 (KARARLAR §5.26 K-C): en düşük satış fiyatı. Boş = denetlenmez; doluysa sıfırdan büyüktür ve liste fiyatını aşamaz.
ALTER TABLE "PriceListItem" ADD COLUMN "floorPrice" DECIMAL(18,4);

ALTER TABLE "PriceListItem"
    ADD CONSTRAINT "PriceListItem_taban_fiyat_check"
    CHECK ("floorPrice" IS NULL OR ("floorPrice" > 0 AND "floorPrice" <= "listPrice"));
