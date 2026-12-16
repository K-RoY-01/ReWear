-- Two-party handover.
--
-- A sale used to close the moment either side said it had happened: the buyer could mark an order
-- delivered on the seller's behalf, and there was no way back once it was. DISPATCHED separates the
-- seller saying "it is on its way" from the buyer saying "I have it", and RETURNED records a
-- declined delivery, which re-lists the garment.
--
-- `ALTER TYPE ... ADD VALUE` is not transactional before PostgreSQL 12; this project targets 17.

ALTER TYPE "DeliveryStatus" ADD VALUE IF NOT EXISTS 'DISPATCHED';
ALTER TYPE "DeliveryStatus" ADD VALUE IF NOT EXISTS 'RETURNED';

-- When the seller handed the order to the courier.
ALTER TABLE "Delivery" ADD COLUMN IF NOT EXISTS "dispatchedAt" TIMESTAMP(3);
