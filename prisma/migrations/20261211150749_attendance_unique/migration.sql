-- CreateIndex
CREATE UNIQUE INDEX "Attendance_slotId_learnerId_key" ON "Attendance"("slotId", "learnerId");

-- CreateIndex
CREATE UNIQUE INDEX "Attendance_slotId_trainerId_key" ON "Attendance"("slotId", "trainerId");

