require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { clerkMiddleware, requireAuth } = require("@clerk/express");
const prisma = require("./db/prisma");
const deviceRoutes = require("./routes/devices");
const adminDeviceRequestRoutes = require("./routes/adminDeviceRequests");
const adminAuditRoutes = require("./routes/adminAuditLogs");

const app = express();
app.use(cors());
app.use(express.json());
app.use(clerkMiddleware());

app.get("/health", async (req, res) => {
  try {
    await prisma.user.count(); // simpsle DB check
    res.json({ ok: true, db: "connected", time: new Date().toISOString() });
  } catch (e) {
    res.status(500).json({
      ok: false,
      db: "error",
      error: e?.message || String(e),
    });
  }
});


app.post("/me/upsert", requireAuth(), async (req, res) => {
  try {
    const clerkUserId = req.auth.userId;

    // pick default org + role
    const org = await prisma.organization.findFirst();
    const role = await prisma.role.findFirst({ where: { name: "User" } }); // or "Admin"

    if (!org) {
      return res.status(400).json({ ok: false, message: "No organization found. Run POST /setup once." });
    }
    if (!role) {
      return res.status(400).json({ ok: false, message: "No role found. Run POST /setup once." });
    }

    const user = await prisma.user.upsert({
      where: { clerkUserId },
      create: {
        clerkUserId,
        orgId: org.id,
        roleId: role.id,
        status: "ACTIVE",
        email: req.body?.email || null,
        fullName: req.body?.fullName || null,
      },
      update: {
        email: req.body?.email || undefined,
        fullName: req.body?.fullName || undefined,
        status: "ACTIVE",
      },
    });

    res.json({ ok: true, clerkUserId, user });
  } catch (e) {
    res.status(500).json({ ok: false, error: e?.message || String(e) });
  }
});


//testing endpoint to verify auth works only

app.get("/debug/auth", requireAuth(), (req, res) => {
  res.json({
    ok: true,
    message: "Token received and verified",
    auth: {
      userId: req.auth().userId,
      sessionId: req.auth().sessionId,
      orgId: req.auth().orgId,
      claims: req.auth().claims,
    },
  });
});

app.get("/users", async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      take: 50,
      orderBy: { createdAt: "desc" },
    });
    res.json(users);
  } catch (e) {
    res.status(500).json({ error: e?.message || String(e) });
  }
});

app.post("/setup", async (req, res) => {
  try {
    const org = await prisma.organization.create({
      data: { name: "Default Organization" },
    });

    const adminRole = await prisma.role.create({
      data: {
        orgId: org.id,
        name: "Admin",
        description: "System Admin",
      },
    });

    const userRole = await prisma.role.create({
      data: {
        orgId: org.id,
        name: "User",
        description: "Standard user",
      },
    });

    res.json({ ok: true, org, adminRole, userRole });
  } catch (e) {
    res.status(500).json({ ok: false, error: e?.message || String(e) });
  }
});


app.use("/devices", deviceRoutes);
app.use("/admin", adminDeviceRequestRoutes);
app.use("/admin", adminAuditRoutes);

const PORT = process.env.PORT || 5001;
app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));
