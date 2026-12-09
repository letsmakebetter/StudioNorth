import { randomBytes, scryptSync } from "node:crypto";
import { config } from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { z } from "zod";
import { PrismaClient } from "../src/generated/prisma/client";

config({ path: ".env.production.local", override: true });

async function main() {
  if (process.env.NODE_ENV !== "production") {
    throw new Error("Production password reset only runs when NODE_ENV=production.");
  }
  const email = z.email().parse(process.env.RESET_ACCOUNT_EMAIL?.trim().toLowerCase());
  const password = z.string().min(16).max(128).parse(process.env.RESET_ACCOUNT_PASSWORD);
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is required.");

  const adapter = new PrismaPg(connectionString);
  const prisma = new PrismaClient({ adapter });
  try {
    const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (!user) throw new Error("No account exists for RESET_ACCOUNT_EMAIL.");
    const passwordSalt = randomBytes(16).toString("hex");
    const passwordHash = scryptSync(password, passwordSalt, 64).toString("hex");
    await prisma.user.update({ where: { id: user.id }, data: { passwordSalt, passwordHash } });
    await prisma.loginAttempt.deleteMany({ where: { email } });
    console.info("Production password updated. Remove the temporary RESET_ACCOUNT_* environment values.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Production password reset failed.");
  process.exitCode = 1;
});
