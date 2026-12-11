-- AlterTable
ALTER TABLE "Survey" ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "isOpen" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "SurveyResponse" ADD COLUMN     "trainerId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "SurveyResponse_surveyId_learnerId_key" ON "SurveyResponse"("surveyId", "learnerId");

-- CreateIndex
CREATE UNIQUE INDEX "SurveyResponse_surveyId_trainerId_key" ON "SurveyResponse"("surveyId", "trainerId");

-- AddForeignKey
ALTER TABLE "SurveyResponse" ADD CONSTRAINT "SurveyResponse_trainerId_fkey" FOREIGN KEY ("trainerId") REFERENCES "Trainer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

