require("dotenv/config");

const { PrismaClient } = require("@prisma/client");
const { PrismaPg } = require("@prisma/adapter-pg");
const { Pool } = require("pg");

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is missing in .env");
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

const adapter = new PrismaPg(pool);

const prisma = new PrismaClient({
  adapter,
});

// Proper shutdown (avoids hanging on Windows)
async function shutdown() {
  try {
    await prisma.$disconnect();
  } catch {}
  try {
    await pool.end();
  } catch {}
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

module.exports = prisma;
