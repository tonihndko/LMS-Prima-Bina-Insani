-- Status "Dipertimbangkan" dihapus (permintaan tim AE, keputusan Toni 2026-12-07).
-- Data lama berstatus DIPERTIMBANGKAN diubah menjadi TIDAK_LULUS sebelum nilai enum dihapus.
UPDATE "Prediction" SET "label" = 'TIDAK_LULUS' WHERE "label" = 'DIPERTIMBANGKAN';
UPDATE "Evaluation" SET "status" = 'TIDAK_LULUS' WHERE "status" = 'DIPERTIMBANGKAN';

-- AlterEnum
BEGIN;
CREATE TYPE "PassStatus_new" AS ENUM ('LULUS', 'TIDAK_LULUS');
ALTER TABLE "Prediction" ALTER COLUMN "label" TYPE "PassStatus_new" USING ("label"::text::"PassStatus_new");
ALTER TABLE "Evaluation" ALTER COLUMN "status" TYPE "PassStatus_new" USING ("status"::text::"PassStatus_new");
ALTER TYPE "PassStatus" RENAME TO "PassStatus_old";
ALTER TYPE "PassStatus_new" RENAME TO "PassStatus";
DROP TYPE "PassStatus_old";
COMMIT;
