import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireAdmin, json, error } from "@/lib/api";

function publicUser(u: {
  id: string;
  email: string;
  name: string;
  role: string;
  createdAt: Date;
  updatedAt: Date;
  sites?: { siteId: string; site?: { id: string; name: string } }[];
}) {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    role: u.role,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
    siteIds: (u.sites || []).map((s) => s.siteId),
    sites: (u.sites || [])
      .map((s) => s.site)
      .filter(Boolean),
  };
}

export async function GET() {
  const { user: actor, response } = await requireAdmin();
  if (response) return response;
  if (actor!.role !== "admin") return error("Only admins can list users", 403);

  const users = await prisma.user.findMany({
    orderBy: { createdAt: "asc" },
    include: {
      sites: { include: { site: { select: { id: true, name: true } } } },
    },
  });
  return json(users.map(publicUser));
}

export async function POST(req: Request) {
  const { user: actor, response } = await requireAdmin();
  if (response) return response;
  if (actor!.role !== "admin") return error("Only admins can create users", 403);

  const body = await req.json().catch(() => null);
  const email = String(body?.email || "")
    .trim()
    .toLowerCase();
  const name = String(body?.name || "").trim() || "User";
  const password = String(body?.password || "");
  const role = body?.role === "operator" ? "operator" : "admin";
  const siteIds = Array.isArray(body?.siteIds)
    ? body.siteIds.map((x: unknown) => String(x))
    : [];

  if (!email || !password) return error("Email and password required");
  if (password.length < 8) return error("Password must be at least 8 characters");

  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) return error("Email already in use", 409);

  const passwordHash = await bcrypt.hash(password, 10);
  const created = await prisma.user.create({
    data: {
      email,
      name,
      passwordHash,
      role,
      sites: siteIds.length
        ? { create: siteIds.map((siteId: string) => ({ siteId })) }
        : undefined,
    },
    include: {
      sites: { include: { site: { select: { id: true, name: true } } } },
    },
  });
  return json(publicUser(created), 201);
}
