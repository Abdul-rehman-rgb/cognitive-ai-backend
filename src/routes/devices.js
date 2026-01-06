const express = require("express");
const prisma = require("../db/prisma");
const { writeAuditLog } = require("../services/audit");
const { requireClerkAndPrismaUser } = require("../middlewares/auth");

const router = express.Router();

/**
 * POST /devices/bind
 * body: { deviceUid, platform, model, osVersion, appVersion }
 */
router.post("/bind", requireClerkAndPrismaUser, async (req, res) => {
  console.log("POST /devices/bind hit");
  const user = req.prismaUser;

  const {
    deviceUid,
    platform = null,
    model = null,
    osVersion = null,
    appVersion = null,
  } = req.body || {};

  if (!deviceUid) {
    return res.status(400).json({ ok: false, message: "deviceUid is required" });
  }

  const ip = req.ip;
  const userAgent = req.get("user-agent") || null;

  try {
    // If this exact device already exists for this user -> mark lastSeen
    const existingDevice = await prisma.device.findFirst({
      where: {
        userId: user.id,
        deviceUid,
      },
    });

    if (existingDevice && existingDevice.status === "ACTIVE") {
      await prisma.device.update({
        where: { id: existingDevice.id },
        data: {
          platform,
          model,
          osVersion,
          appVersion,
          lastSeenAt: new Date(),
        },
      });

      await writeAuditLog({
        orgId: user.orgId,
        actorUserId: user.id,
        targetUserId: user.id,
        action: "DEVICE_SEEN",
        entityType: "DEVICE",
        entityId: existingDevice.id,
        ip,
        userAgent,
        metadata: { deviceUid, platform, model, osVersion, appVersion },
      });

      return res.json({ ok: true, status: "ALREADY_BOUND", deviceId: existingDevice.id });
    }

    // Check if user has any ACTIVE device already
    const activeDevices = await prisma.device.findMany({
      where: {
        userId: user.id,
        status: "ACTIVE",
      },
      orderBy: { createdAt: "asc" },
    });

    // If user already has an active device and trying to bind a new one -> admin approval needed
    if (activeDevices.length > 0) {
      // avoid duplicate pending requests for same device
      const pending = await prisma.deviceAccessRequest.findFirst({
        where: {
          userId: user.id,
          deviceUid,
          status: "PENDING",
        },
      });

      if (!pending) {
        const request = await prisma.deviceAccessRequest.create({
          data: {
            orgId: user.orgId,
            userId: user.id,
            deviceUid,
            platform,
            model,
            osVersion,
            appVersion,
            status: "PENDING",
          },
        });

        await writeAuditLog({
          orgId: user.orgId,
          actorUserId: user.id,
          targetUserId: user.id,
          action: "DEVICE_BIND_REQUESTED",
          entityType: "DEVICE_ACCESS_REQUEST",
          entityId: request.id,
          ip,
          userAgent,
          metadata: {
            deviceUid,
            platform,
            model,
            osVersion,
            appVersion,
            activeDevices: activeDevices.map((d) => ({
              id: d.id,
              deviceUid: d.deviceUid,
              platform: d.platform,
              model: d.model,
            })),
          },
        });
      }

      return res.status(202).json({
        ok: false,
        status: "PENDING_ADMIN_APPROVAL",
        message: "You are already bound to another device. Admin approval required.",
      });
    }

    // No active device -> allow binding
    const created = await prisma.device.create({
      data: {
        orgId: user.orgId,
        userId: user.id,
        deviceUid,
        platform,
        model,
        osVersion,
        appVersion,
        status: "ACTIVE",
        isPrimary: true,
        lastSeenAt: new Date(),
      },
    });

    await writeAuditLog({
      orgId: user.orgId,
      actorUserId: user.id,
      targetUserId: user.id,
      action: "DEVICE_BOUND",
      entityType: "DEVICE",
      entityId: created.id,
      ip,
      userAgent,
      metadata: { deviceUid, platform, model, osVersion, appVersion },
    });

    return res.json({ ok: true, status: "BOUND", deviceId: created.id });
  } catch (e) {
    return res.status(500).json({ ok: false, error: e?.message || String(e) });
  }
});

module.exports = router;
