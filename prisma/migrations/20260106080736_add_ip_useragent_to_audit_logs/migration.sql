-- AlterTable
ALTER TABLE "audit_logs" ADD COLUMN     "ip" VARCHAR,
ADD COLUMN     "metadata" JSONB,
ADD COLUMN     "user_agent" TEXT;

-- CreateIndex
CREATE INDEX "audit_logs_org_id_idx" ON "audit_logs"("org_id");

-- CreateIndex
CREATE INDEX "audit_logs_actor_user_id_idx" ON "audit_logs"("actor_user_id");

-- CreateIndex
CREATE INDEX "audit_logs_target_user_id_idx" ON "audit_logs"("target_user_id");

-- CreateIndex
CREATE INDEX "audit_logs_action_idx" ON "audit_logs"("action");
