-- Cash on delivery.
--
-- ReWear takes no payment, so the escrowed Payment table is replaced by a Delivery record: the
-- exact address, the cash to collect on arrival, and whether that collection happened.
-- Generated with `prisma migrate diff`; the drops are guarded so this still runs on a database
-- that never had the payment table.

-- CreateEnum
CREATE TYPE "DeliveryStatus" AS ENUM ('DUE', 'DELIVERED', 'CANCELLED');

-- DropForeignKey
ALTER TABLE IF EXISTS "Payment" DROP CONSTRAINT IF EXISTS "Payment_transactionId_fkey";

-- DropForeignKey
ALTER TABLE IF EXISTS "Payment" DROP CONSTRAINT IF EXISTS "Payment_payerId_fkey";

-- DropForeignKey
ALTER TABLE IF EXISTS "Payment" DROP CONSTRAINT IF EXISTS "Payment_payeeId_fkey";

-- DropTable
DROP TABLE IF EXISTS "Payment";

-- DropEnum
DROP TYPE IF EXISTS "PaymentMethod";

-- DropEnum
DROP TYPE IF EXISTS "PaymentState";

-- CreateTable
CREATE TABLE "Delivery" (
    "id" TEXT NOT NULL,
    "transactionId" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "buyerId" TEXT NOT NULL,
    "sellerId" TEXT NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'BDT',
    "status" "DeliveryStatus" NOT NULL DEFAULT 'DUE',
    "recipientName" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "addressLine1" TEXT NOT NULL,
    "addressLine2" TEXT,
    "city" TEXT NOT NULL,
    "postcode" TEXT,
    "landmark" TEXT,
    "instructions" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deliveredAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),

    CONSTRAINT "Delivery_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Delivery_transactionId_key" ON "Delivery"("transactionId");

-- CreateIndex
CREATE INDEX "Delivery_buyerId_status_idx" ON "Delivery"("buyerId", "status");

-- CreateIndex
CREATE INDEX "Delivery_sellerId_status_idx" ON "Delivery"("sellerId", "status");

-- CreateIndex
CREATE INDEX "Delivery_listingId_idx" ON "Delivery"("listingId");

-- AddForeignKey
ALTER TABLE "Delivery" ADD CONSTRAINT "Delivery_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "CircularTransaction"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Delivery" ADD CONSTRAINT "Delivery_buyerId_fkey" FOREIGN KEY ("buyerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Delivery" ADD CONSTRAINT "Delivery_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

