-- AlterTable
ALTER TABLE "ToolConnection" ADD COLUMN     "details" JSONB,
ADD COLUMN     "enabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "webhookUrl" TEXT;
