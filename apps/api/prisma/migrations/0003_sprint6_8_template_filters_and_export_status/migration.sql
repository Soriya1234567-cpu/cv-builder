-- CreateEnum
CREATE TYPE "ExportStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED');

-- DropIndex
DROP INDEX "Template_isPublished_isPremium_idx";

-- AlterTable
ALTER TABLE "Template" ADD COLUMN     "columns" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "industry" TEXT NOT NULL DEFAULT 'general',
ADD COLUMN     "isAtsFriendly" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "jobLevel" TEXT NOT NULL DEFAULT 'all',
ADD COLUMN     "recommendedPages" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "style" TEXT NOT NULL DEFAULT 'professional',
ADD COLUMN     "supportsEnglish" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "supportsPhoto" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Download" ADD COLUMN     "completedAt" TIMESTAMP(3),
ADD COLUMN     "errorMessage" TEXT,
ADD COLUMN     "jobId" TEXT,
ADD COLUMN     "status" "ExportStatus" NOT NULL DEFAULT 'PENDING';

-- CreateIndex
CREATE INDEX "Template_isPublished_isPremium_isAtsFriendly_columns_idx" ON "Template"("isPublished", "isPremium", "isAtsFriendly", "columns");

-- CreateIndex
CREATE INDEX "Template_industry_jobLevel_idx" ON "Template"("industry", "jobLevel");

-- CreateIndex
CREATE INDEX "Download_status_idx" ON "Download"("status");

-- CreateIndex
CREATE INDEX "Download_jobId_idx" ON "Download"("jobId");
