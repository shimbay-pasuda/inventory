ALTER TABLE "SaleItem"
ADD COLUMN "purchaseCostAtSale" INTEGER NOT NULL DEFAULT 0;

UPDATE "SaleItem"
SET "purchaseCostAtSale" = "purchasePriceAtSale" * "quantity";

ALTER TABLE "SaleItem"
DROP COLUMN "purchasePriceAtSale";

ALTER TABLE "SaleItem"
ALTER COLUMN "purchaseCostAtSale" DROP DEFAULT;
