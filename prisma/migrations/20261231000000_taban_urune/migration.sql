-- En düşük satış fiyatı ürün başına tektir (A-10): fiyat listesi satırından ürüne taşınır.
ALTER TABLE "Product" ADD COLUMN "floorPrice" DECIMAL(18,4);
ALTER TABLE "Product" ADD CONSTRAINT "Product_floorPrice_check" CHECK ("floorPrice" IS NULL OR "floorPrice" > 0);
-- Satırlarda farklı değer varsa en düşüğü alınır; hiçbir satır kendi sınırının altında kalmaz.
UPDATE "Product" p SET "floorPrice" = (SELECT MIN(i."floorPrice") FROM "PriceListItem" i WHERE i."productId" = p."id");
ALTER TABLE "PriceListItem" DROP CONSTRAINT "PriceListItem_taban_fiyat_check";
ALTER TABLE "PriceListItem" DROP COLUMN "floorPrice";
