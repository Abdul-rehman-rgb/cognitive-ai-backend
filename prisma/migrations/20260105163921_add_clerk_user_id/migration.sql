/*
  Warnings:

  - A unique constraint covering the columns `[clerk_user_id]` on the table `organizations` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "organizations" ADD COLUMN     "clerk_user_id" VARCHAR;

-- CreateIndex
CREATE UNIQUE INDEX "organizations_clerk_user_id_key" ON "organizations"("clerk_user_id");
