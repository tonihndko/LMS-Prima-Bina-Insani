-- AlterTable
ALTER TABLE "Attachment" ADD COLUMN     "assignmentId" TEXT;

-- CreateIndex
CREATE INDEX "Attachment_assignmentId_idx" ON "Attachment"("assignmentId");

-- AddForeignKey
ALTER TABLE "Attachment" ADD CONSTRAINT "Attachment_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "Assignment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Setiap berkas tetap milik tepat satu induk: materi, jawaban, atau latihan.
ALTER TABLE "Attachment" DROP CONSTRAINT "Attachment_single_parent";
ALTER TABLE "Attachment" ADD CONSTRAINT "Attachment_single_parent" CHECK (num_nonnulls("materialId", "submissionId", "assignmentId") = 1);
