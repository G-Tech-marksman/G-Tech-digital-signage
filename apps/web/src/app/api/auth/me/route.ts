import bcrypt from "bcryptjs";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { error, json } from "@/lib/api";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return error("Unauthorized", 401);
  const withSites = await prisma.user.findUnique({
    where: { id: user.id },
    include: {
      sites: { include: { site: { select: { id: true, name: true } } } },
    },
  });
  return json({
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    siteIds: (withSites?.sites || []).map((s) => s.siteId),
    sites: (withSites?.sites || []).map((s) => s.site).filter(Boolean),
  });
}

export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user) return error("Unauthorized", 401);

  const body = await req.json().catch(() => null);
  const data: { email?: string; name?: string; passwordHash?: string } = {};

  if (body?.email) {
    const email = String(body.email).trim().toLowerCase();
    if (!email.includes("@")) return error("Invalid email");
    const clash = await prisma.user.findFirst({
      where: { email, NOT: { id: user.id } },
    });
    if (clash) return error("Email already in use", 409);
    data.email = email;
  }

  if (body?.name !== undefined) {
    data.name = String(body.name || "").trim() || user.name;
  }

  if (body?.password) {
    const password = String(body.password);
    if (password.length < 8) return error("Password must be at least 8 characters");
    data.passwordHash = await bcrypt.hash(password, 10);
  }

  const updated = await prisma.user.update({ where: { id: user.id }, data });
  return json({
    id: updated.id,
    email: updated.email,
    name: updated.name,
    role: updated.role,
  });
}
