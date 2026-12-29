import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const email = (process.env.ADMIN_EMAIL || "rami@g-tech.tech").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "Aboora1993@2020";
  const passwordHash = await bcrypt.hash(password, 10);

  // Migrate legacy default admin email if present
  const legacy = await prisma.user.findUnique({ where: { email: "admin@signage.local" } });
  if (legacy && legacy.email !== email) {
    const taken = await prisma.user.findUnique({ where: { email } });
    if (!taken) {
      await prisma.user.update({
        where: { id: legacy.id },
        data: { email, passwordHash, name: "Admin", role: "admin" },
      });
      console.log(`Migrated admin ${legacy.email} -> ${email}`);
      return;
    }
  }

  await prisma.user.upsert({
    where: { email },
    update: { passwordHash, role: "admin", name: "Admin" },
    create: {
      email,
      passwordHash,
      name: "Admin",
      role: "admin",
    },
  });

  await prisma.branding.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      companyName: "Altera Corp",
      productName: "Digital Signage",
      tagline: "Sign in to push content to your screens.",
      accentColor: "#2D9CDB",
      accentColor2: "#7CC4F0",
    },
  });

  await prisma.about.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      country: "Israel",
      email: "RamiX.Ghabboun@alter.comn",
      company: "",
    },
  });

  console.log(`Admin ready: ${email}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
