-- AlterEnum
ALTER TYPE "OrderStatus" ADD VALUE 'PENDING_ACCEPTANCE';

-- CreateTable
CREATE TABLE "LaundryHours" (
    "id" TEXT NOT NULL,
    "dayOfWeek" INTEGER NOT NULL,
    "openTime" TEXT NOT NULL,
    "closeTime" TEXT NOT NULL,
    "isClosed" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LaundryHours_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "LaundryHours_dayOfWeek_key" ON "LaundryHours"("dayOfWeek");
