const prisma = require("../db/prisma");

async function writeAuditLog({
  orgId,
  actorUserId = null,
  targetUserId = null,
  action,
  entityType = null,
  entityId = null,
  ip = null,
  userAgent = null,
  metadata = null,
}) {
  return prisma.auditLog.create({
    data: {
      orgId,
      actorUserId,
      targetUserId,
      action,
      entityType,
      entityId,
      ip,
      userAgent,
      metadata,
    },
  });
}

module.exports = { writeAuditLog };
