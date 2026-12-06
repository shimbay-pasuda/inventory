CREATE TABLE "Shipment" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "note" TEXT,

    CONSTRAINT "Shipment_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "StockBatch" ADD COLUMN "shipmentId" TEXT;

ALTER TABLE "StockBatch" ADD CONSTRAINT "StockBatch_shipmentId_fkey"
  FOREIGN KEY ("shipmentId") REFERENCES "Shipment"("id") ON DELETE SET NULL ON UPDATE CASCADE;
