import "dotenv/config";
import { prisma } from "../lib/prisma";
import { hashPassword } from "../lib/crypto";
import { validatePasswordPolicy } from "../lib/passwordPolicy";
import { isValidEmail } from "../lib/validation";

async function main() {
  const email = (process.env.INITIAL_ADMIN_USERNAME || process.argv[2] || "").trim().toLowerCase();
  const password = process.env.INITIAL_ADMIN_PASSWORD || process.argv[3] || "";

  if (!email || !password) {
    console.error(
      "Usage: set INITIAL_ADMIN_USERNAME (valid email) and INITIAL_ADMIN_PASSWORD in .env (or pass as CLI args)."
    );
    process.exit(1);
  }

  if (!isValidEmail(email)) {
    console.error("Invalid admin email address.");
    process.exit(1);
  }

  const policy = validatePasswordPolicy(password, email);
  if (!policy.valid) {
    console.error("Password does not meet security policy:", policy.errors.join(" "));
    process.exit(1);
  }

  console.log(`Configuring ADMIN account: "${email}"...`);

  const hashedPassword = hashPassword(policy.normalized);

  const admin = await prisma.user.upsert({
    where: { email },
    update: {
      passwordHash: hashedPassword,
      role: "ADMIN",
      isActive: true,
      mustChangePassword: false,
      passwordChangedAt: new Date(),
    },
    create: {
      name: "ApoDocs Platform Admin",
      email,
      identifier: email,
      passwordHash: hashedPassword,
      role: "ADMIN",
      isActive: true,
      mustChangePassword: false,
      passwordChangedAt: new Date(),
    },
    select: {
      id: true,
      email: true,
      role: true,
    },
  });

  console.log(`ADMIN configured: ${admin.email} (${admin.role})`);
}

main()
  .catch((e) => {
    console.error("Failed to create initial ADMIN:", e instanceof Error ? e.message : "unknown");
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
