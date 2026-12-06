ALTER TYPE "Payment" ADD VALUE 'DEBT';

CREATE TABLE "Debt" (
    "id" TEXT NOT NULL,
    "saleId" TEXT NOT NULL,
    "debtorName" TEXT NOT NULL,
    "debtorPhone" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "isPaid" BOOLEAN NOT NULL DEFAULT false,
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Debt_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Debt_saleId_key" ON "Debt"("saleId");

ALTER TABLE "Debt" ADD CONSTRAINT "Debt_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "Sale"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
