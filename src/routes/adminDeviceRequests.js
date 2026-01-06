const express = require("express");
const prisma = require("../db/prisma");
const { writeAuditLog } = require("../services/audit");
const { requireClerkAndPrismaUser } = require("../middlewares/auth");
const { requireAdmin } = require("../middlewares/requireAdmin");

const router = express.Router();

/**
 * GET /admin/device-requests?status=PENDING
 */
router.get("/device-requests", requireClerkAndPrismaUser, requireAdmin, async (req, res) => {
  const admin = req.prismaUser;
  const status = (req.query.status || "PENDING").toString();

  const requests = await prisma.deviceAccessRequest.findMany({
    where: { orgId: admin.orgId, status },
    orderBy: { requestedAt: "desc" },
    include: {
      user: { select: { id: true, fullName: true, email: true, phone: true } },
    },
  });

  res.json({ ok: true, requests });
});

/**
 * POST /admin/device-requests/:id/approve
 * body: { note, deactivateOthers=true }
 */
router.post("/device-requests/:id/approve", requireClerkAndPrismaUser, requireAdmin, async (req, res) => {
  const admin = req.prismaUser;
  const id = req.params.id;
  const note = req.body?.note || null;
  const deactivateOthers = req.body?.deactivateOthers !== false;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const request = await tx.deviceAccessRequest.findFirst({
        where: { id, orgId: admin.orgId },
      });

      if (!request) throw new Error("Request not found");
      if (request.status !== "PENDING") throw new Error("Request is not PENDING");

      const updatedReq = await tx.deviceAccessRequest.update({
        where: { id: request.id },
        data: {
          status: "APPROVED",
          reviewedById: admin.id,
          reviewedAt: new Date(),
          reviewNote: note,
        },
      });

      if (deactivateOthers) {
        await tx.device.updateMany({
          where: { userId: request.userId, orgId: admin.orgId, status: "ACTIVE" },
          data: { status: "INACTIVE", isPrimary: false },
        });
      }

      // Create or activate the device
      const existingDevice = await tx.device.findFirst({
        where: { userId: request.userId, deviceUid: request.deviceUid },
      });

      const device = existingDevice
        ? await tx.device.update({
            where: { id: existingDevice.id },
            data: {
              orgId: admin.orgId,
              status: "ACTIVE",
              isPrimary: true,
              platform: request.platform,
              model: request.model,
              osVersion: request.osVersion,
              appVersion: request.appVersion,
              lastSeenAt: new Date(),
            },
          })
        : await tx.device.create({
            data: {
              orgId: admin.orgId,
              userId: request.userId,
              deviceUid: request.deviceUid,
              platform: request.platform,
              model: request.model,
              osVersion: request.osVersion,
              appVersion: request.appVersion,
              status: "ACTIVE",
              isPrimary: true,
              lastSeenAt: new Date(),
            },
          });

      await writeAuditLog({
        orgId: admin.orgId,
        actorUserId: admin.id,
        targetUserId: request.userId,
        action: "DEVICE_BIND_APPROVED",
        entityType: "DEVICE_ACCESS_REQUEST",
        entityId: request.id,
        ip: null,
        userAgent: null,
        metadata: {
          note,
          deactivateOthers,
          deviceId: device.id,
          deviceUid: device.deviceUid,
        },
      });

      return { updatedReq, device };
    });

    res.json({ ok: true, status: "APPROVED", ...result });
  } catch (e) {
    res.status(400).json({ ok: false, error: e?.message || String(e) });
  }
});

/**
 * POST /admin/device-requests/:id/reject
 * body: { note }
 */
router.post("/device-requests/:id/reject", requireClerkAndPrismaUser, requireAdmin, async (req, res) => {
  const admin = req.prismaUser;
  const id = req.params.id;
  const note = req.body?.note || null;

  try {
    const request = await prisma.deviceAccessRequest.findFirst({
      where: { id, orgId: admin.orgId },
    });

    if (!request) return res.status(404).json({ ok: false, message: "Request not found" });
    if (request.status !== "PENDING") return res.status(400).json({ ok: false, message: "Request is not PENDING" });

    const updatedReq = await prisma.deviceAccessRequest.update({
      where: { id: request.id },
      data: {
        status: "REJECTED",
        reviewedById: admin.id,
        reviewedAt: new Date(),
        reviewNote: note,
      },
    });

    await writeAuditLog({
      orgId: admin.orgId,
      actorUserId: admin.id,
      targetUserId: request.userId,
      action: "DEVICE_BIND_REJECTED",
      entityType: "DEVICE_ACCESS_REQUEST",
      entityId: request.id,
      metadata: { note },
    });

    res.json({ ok: true, status: "REJECTED", request: updatedReq });
  } catch (e) {
    res.status(500).json({ ok: false, error: e?.message || String(e) });
  }
});

module.exports = router;
