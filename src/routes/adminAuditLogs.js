const express = require("express");
const prisma = require("../db/prisma");
const { requireClerkAndPrismaUser } = require("../middlewares/auth");
const { requireAdmin } = require("../middlewares/requireAdmin");

const router = express.Router();

/**
 * GET /admin/audit-logs?action=DEVICE_BIND_REQUESTED&targetUserId=...&limit=50
 */
router.get("/audit-logs", requireClerkAndPrismaUser, requireAdmin, async (req, res) => {
  const admin = req.prismaUser;

  const action = req.query.action ? String(req.query.action) : null;
  const targetUserId = req.query.targetUserId ? String(req.query.targetUserId) : null;
  const limit = Math.min(Number(req.query.limit || 50), 200);

  const where = { orgId: admin.orgId };
  if (action) where.action = action;
  if (targetUserId) where.targetUserId = targetUserId;

  const logs = await prisma.auditLog.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: limit,
    include: {
      actorUser: { select: { id: true, fullName: true, email: true } },
      targetUser: { select: { id: true, fullName: true, email: true } },
    },
  });

  res.json({ ok: true, logs });
});

module.exports = router;
