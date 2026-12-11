-- AlterTable
ALTER TABLE "InvoiceLine" ADD COLUMN     "enrollmentId" TEXT,
ADD COLUMN     "position" INTEGER NOT NULL DEFAULT 0;

