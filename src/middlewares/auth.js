const prisma = require("../db/prisma");
const { requireAuth } = require("@clerk/express");

/**
 * requireAuth() verifies the Clerk token and sets req.auth.userId
 * then we map that Clerk userId to our Prisma User via clerkUserId
 */
const requireClerkAndPrismaUser = [
  requireAuth(),
  async (req, res, next) => {
    try {
      const clerkUserId = req.auth.userId;

      const user = await prisma.user.findFirst({
        where: { clerkUserId },
        include: { role: true, org: true },
      });

      if (!user) {
        return res.status(403).json({
          ok: false,
          message:
            "User is authenticated in Clerk but not found in local DB. Create user after first login (upsert).",
        });
      }

      req.prismaUser = user;
      next();
    } catch (e) {
      res.status(500).json({ ok: false, error: e?.message || String(e) });
    }
  },
];

module.exports = { requireClerkAndPrismaUser };
