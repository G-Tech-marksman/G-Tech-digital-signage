import { prisma } from "@/lib/prisma";
import { requireAdmin, json, error } from "@/lib/api";
import { generatePairingCode } from "@/lib/codes";
import { accessibleSiteIds, canAccessSite } from "@/lib/sites";

export async function GET(req: Request) {
  const { user, response } = await requireAdmin();
  if (response) return response;

  const siteIdParam = new URL(req.url).searchParams.get("siteId");
  const ids = await accessibleSiteIds(user!);

  let where: { siteId?: string | null | { in: string[] } } = {};
  if (siteIdParam) {
    if (!(await canAccessSite(user!, siteIdParam))) return error("Forbidden", 403);
    where = { siteId: siteIdParam };
  } else if (ids !== "all") {
    // Operators only see screens on their sites (plus unassigned if admin-only — hide unassigned for operators)
    where = { siteId: { in: ids } };
  }

  const screens = await prisma.screen.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      currentPlaylist: { select: { id: true, name: true } },
      site: { select: { id: true, name: true } },
    },
  });
  return json(screens);
}

export async function POST(req: Request) {
  const { user, response } = await requireAdmin();
  if (response) return response;

  const body = await req.json().catch(() => null);
  const name = String(body?.name || "").trim() || "New Screen";
  const siteId = body?.siteId ? String(body.siteId) : null;

  if (siteId) {
    if (!(await canAccessSite(user!, siteId))) return error("Forbidden", 403);
    const site = await prisma.site.findUnique({ where: { id: siteId } });
    if (!site) return error("Site not found", 404);
  } else if (user!.role !== "admin") {
    return error("Operators must assign a new screen to one of their sites", 400);
  }

  let pairingCode = generatePairingCode();
  for (let i = 0; i < 5; i++) {
    const exists = await prisma.screen.findUnique({ where: { pairingCode } });
    if (!exists) break;
    pairingCode = generatePairingCode();
  }

  const screen = await prisma.screen.create({
    data: {
      name,
      pairingCode,
      status: "unpaired",
      siteId,
    },
    include: {
      currentPlaylist: { select: { id: true, name: true } },
      site: { select: { id: true, name: true } },
    },
  });

  return json(screen, 201);
}

export async function DELETE() {
  return error("Use /api/screens/[id]", 405);
}
