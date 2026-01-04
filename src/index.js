const express = require("express");
const cors = require("cors");
require("dotenv").config();

const prisma = require("./db/prisma");

const app = express();
app.use(cors());
app.use(express.json());

app.get("/health", async (req, res) => {
  try {
    await prisma.user.count(); // simple DB check
    res.json({ ok: true, db: "connected", time: new Date().toISOString() });
  } catch (e) {
    res.status(500).json({
      ok: false,
      db: "error",
      error: e?.message || String(e),
    });
  }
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

const PORT = process.env.PORT || 5001;
app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));
