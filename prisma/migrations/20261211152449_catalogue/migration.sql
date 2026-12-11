-- AlterTable
ALTER TABLE "Opportunity" ADD COLUMN     "sessionId" TEXT;

-- AlterTable
ALTER TABLE "Organization" ADD COLUMN     "catalogEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "catalogIntro" TEXT,
ADD COLUMN     "catalogSlug" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Organization_catalogSlug_key" ON "Organization"("catalogSlug");

-- AddForeignKey
ALTER TABLE "Opportunity" ADD CONSTRAINT "Opportunity_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "Session"("id") ON DELETE SET NULL ON UPDATE CASCADE;

