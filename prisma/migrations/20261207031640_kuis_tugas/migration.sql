-- CreateEnum
CREATE TYPE "AssignmentKind" AS ENUM ('TUGAS', 'KUIS');

-- AlterTable
ALTER TABLE "Assignment" ADD COLUMN     "kind" "AssignmentKind" NOT NULL DEFAULT 'TUGAS';

-- AlterTable
ALTER TABLE "Submission" ADD COLUMN     "choices" INTEGER[] DEFAULT ARRAY[]::INTEGER[];

-- CreateTable
CREATE TABLE "QuizQuestion" (
    "id" TEXT NOT NULL,
    "assignmentId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "prompt" TEXT NOT NULL,
    "options" TEXT[],
    "correctIndex" INTEGER NOT NULL,

    CONSTRAINT "QuizQuestion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "QuizQuestion_assignmentId_position_key" ON "QuizQuestion"("assignmentId", "position");

-- AddForeignKey
ALTER TABLE "QuizQuestion" ADD CONSTRAINT "QuizQuestion_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "Assignment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
