import { prisma } from "@/lib/prisma";
import { requireAdmin, json, error } from "@/lib/api";
import { accessibleSiteIds, siteWhere } from "@/lib/sites";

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

export async function GET() {
  const { user, response } = await requireAdmin();
  if (response) return response;

  const ids = await accessibleSiteIds(user!);
  const sites = await prisma.site.findMany({
    where: siteWhere(ids),
    orderBy: { name: "asc" },
    include: siteInclude,
  });
  return json(sites);
}

export async function POST(req: Request) {
  const { user, response } = await requireAdmin();
  if (response) return response;

  const body = await req.json().catch(() => null);
  const name = String(body?.name || "").trim();
  if (!name) return error("Site name required");
  const notes = String(body?.notes || "").trim();

  // Only admins create sites; operators manage assigned ones.
  if (user!.role !== "admin") return error("Only admins can create sites", 403);

  const site = await prisma.site.create({
    data: { name, notes },
    include: siteInclude,
  });
  return json(site, 201);
}
