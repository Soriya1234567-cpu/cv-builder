-- AlterTable
ALTER TABLE "Resume" ADD COLUMN     "unlockedAt" TIMESTAMP(3),
ADD COLUMN     "unlockedBySubscriptionId" TEXT;

-- AlterTable
ALTER TABLE "Subscription" ADD COLUMN     "cvLimit" INTEGER NOT NULL DEFAULT 10,
ADD COLUMN     "cvUsed" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX "Resume_unlockedBySubscriptionId_idx" ON "Resume"("unlockedBySubscriptionId");

-- AddForeignKey
ALTER TABLE "Resume" ADD CONSTRAINT "Resume_unlockedBySubscriptionId_fkey" FOREIGN KEY ("unlockedBySubscriptionId") REFERENCES "Subscription"("id") ON DELETE SET NULL ON UPDATE CASCADE;
