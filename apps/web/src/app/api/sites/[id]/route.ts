import { prisma } from "@/lib/prisma";
import { requireAdmin, json, error } from "@/lib/api";
import { canAccessSite } from "@/lib/sites";

type Params = { params: Promise<{ id: string }> };

const siteInclude = {
  screens: {
    orderBy: { name: "asc" as const },
    include: { currentPlaylist: { select: { id: true, name: true } } },
  },
  users: {
    include: { user: { select: { id: true, name: true, email: true } } },
  },
  _count: { select: { screens: true, users: true } },
};

export async function GET(_req: Request, { params }: Params) {
  const { user, response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;
  if (!(await canAccessSite(user!, id))) return error("Forbidden", 403);

  const site = await prisma.site.findUnique({ where: { id }, include: siteInclude });
  if (!site) return error("Not found", 404);
  return json(site);
}

export async function PATCH(req: Request, { params }: Params) {
  const { user, response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;
  if (!(await canAccessSite(user!, id))) return error("Forbidden", 403);

  const body = await req.json().catch(() => null);
  const data: { name?: string; notes?: string } = {};
  if (body?.name != null) {
    const name = String(body.name).trim();
    if (!name) return error("Site name required");
    data.name = name;
  }
  if (body?.notes != null) data.notes = String(body.notes).trim();

  // Optional: admin can set userIds assigned to this site
  if (body?.userIds !== undefined) {
    if (user!.role !== "admin") return error("Only admins can assign users to sites", 403);
    const userIds: string[] = [];
    if (Array.isArray(body.userIds)) {
      for (const value of body.userIds as unknown[]) {
        const userId = String(value);
        if (!userIds.includes(userId)) userIds.push(userId);
      }
    }
    await prisma.$transaction(async (tx) => {
      await tx.userSite.deleteMany({ where: { siteId: id } });
      if (userIds.length) {
        await tx.userSite.createMany({
          data: userIds.map((userId) => ({ userId, siteId: id })),
          skipDuplicates: true,
        });
      }
    });
  }

  try {
    const site = await prisma.site.update({
      where: { id },
      data,
      include: siteInclude,
    });
    return json(site);
  } catch {
    return error("Not found", 404);
  }
}

export async function DELETE(_req: Request, { params }: Params) {
  const { user, response } = await requireAdmin();
  if (response) return response;
  if (user!.role !== "admin") return error("Only admins can delete sites", 403);
  const { id } = await params;
  try {
    await prisma.site.delete({ where: { id } });
    return json({ ok: true });
  } catch {
    return error("Not found", 404);
  }
}
