import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireAdmin, json, error } from "@/lib/api";

type Params = { params: Promise<{ id: string }> };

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

export async function PATCH(req: Request, { params }: Params) {
  const { user: actor, response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;
  const body = await req.json().catch(() => null);

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) return error("Not found", 404);

  const isSelf = actor!.id === id;
  if (!isSelf && actor!.role !== "admin") {
    return error("Only admins can edit other users", 403);
  }

  const data: {
    email?: string;
    name?: string;
    role?: string;
    passwordHash?: string;
  } = {};

  if (body?.email) {
    const email = String(body.email).trim().toLowerCase();
    if (!email.includes("@")) return error("Invalid email");
    const clash = await prisma.user.findFirst({
      where: { email, NOT: { id } },
    });
    if (clash) return error("Email already in use", 409);
    data.email = email;
  }

  if (body?.name !== undefined) {
    data.name = String(body.name || "").trim() || target.name;
  }

  if (body?.role !== undefined) {
    if (actor!.role !== "admin") return error("Only admins can change roles", 403);
    data.role = body.role === "operator" ? "operator" : "admin";
  }

  if (body?.password) {
    const password = String(body.password);
    if (password.length < 8) return error("Password must be at least 8 characters");
    data.passwordHash = await bcrypt.hash(password, 10);
  }

  if (data.role === "operator" && target.role === "admin") {
    const adminCount = await prisma.user.count({ where: { role: "admin" } });
    if (adminCount <= 1) return error("Cannot demote the last admin", 400);
  }

  if (body?.siteIds !== undefined) {
    if (actor!.role !== "admin") return error("Only admins can assign sites", 403);
    const siteIds: string[] = [];
    if (Array.isArray(body.siteIds)) {
      for (const value of body.siteIds as unknown[]) {
        const siteId = String(value);
        if (!siteIds.includes(siteId)) siteIds.push(siteId);
      }
    }
    await prisma.$transaction(async (tx) => {
      await tx.userSite.deleteMany({ where: { userId: id } });
      if (siteIds.length) {
        await tx.userSite.createMany({
          data: siteIds.map((siteId) => ({ userId: id, siteId })),
          skipDuplicates: true,
        });
      }
    });
  }

  const updated = await prisma.user.update({
    where: { id },
    data,
    include: {
      sites: { include: { site: { select: { id: true, name: true } } } },
    },
  });
  return json(publicUser(updated));
}

export async function DELETE(_req: Request, { params }: Params) {
  const { user: actor, response } = await requireAdmin();
  if (response) return response;
  if (actor!.role !== "admin") return error("Only admins can delete users", 403);

  const { id } = await params;
  if (actor!.id === id) return error("Cannot delete your own account", 400);

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) return error("Not found", 404);

  if (target.role === "admin") {
    const adminCount = await prisma.user.count({ where: { role: "admin" } });
    if (adminCount <= 1) return error("Cannot delete the last admin", 400);
  }

  await prisma.user.delete({ where: { id } });
  return json({ ok: true });
}
