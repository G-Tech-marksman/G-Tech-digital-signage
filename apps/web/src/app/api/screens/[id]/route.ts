import { prisma } from "@/lib/prisma";
import { requireAdmin, json, error } from "@/lib/api";
import { generatePairingCode } from "@/lib/codes";
import { canAccessScreen, canAccessSite } from "@/lib/sites";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  const { user, response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;

  const screen = await prisma.screen.findUnique({
    where: { id },
    include: {
      currentPlaylist: { select: { id: true, name: true } },
      site: { select: { id: true, name: true } },
    },
  });
  if (!screen) return error("Not found", 404);
  if (!(await canAccessScreen(user!, screen))) return error("Forbidden", 403);
  return json(screen);
}

export async function PATCH(req: Request, { params }: Params) {
  const { user, response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;
  const body = await req.json().catch(() => null);

  const existing = await prisma.screen.findUnique({ where: { id } });
  if (!existing) return error("Not found", 404);
  if (!(await canAccessScreen(user!, existing))) return error("Forbidden", 403);

  const data: {
    name?: string;
    siteId?: string | null;
    pairingCode?: string | null;
    deviceToken?: string | null;
    status?: string;
  } = {};
  if (body?.name) data.name = String(body.name).trim();
  if (body?.siteId !== undefined) {
    const siteId = body.siteId ? String(body.siteId) : null;
    if (siteId) {
      if (!(await canAccessSite(user!, siteId))) return error("Forbidden", 403);
      const site = await prisma.site.findUnique({ where: { id: siteId } });
      if (!site) return error("Site not found", 404);
    } else if (user!.role !== "admin") {
      return error("Operators cannot leave a screen without a site", 400);
    }
    data.siteId = siteId;
  }
  if (body?.resetPairing) {
    data.pairingCode = generatePairingCode();
    data.deviceToken = null;
    data.status = "unpaired";
  }

  try {
    const screen = await prisma.screen.update({
      where: { id },
      data,
      include: {
        currentPlaylist: { select: { id: true, name: true } },
        site: { select: { id: true, name: true } },
      },
    });
    return json(screen);
  } catch {
    return error("Not found", 404);
  }
}

export async function DELETE(_req: Request, { params }: Params) {
  const { user, response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;
  const existing = await prisma.screen.findUnique({ where: { id } });
  if (!existing) return error("Not found", 404);
  if (!(await canAccessScreen(user!, existing))) return error("Forbidden", 403);
  try {
    await prisma.screen.delete({ where: { id } });
    return json({ ok: true });
  } catch {
    return error("Not found", 404);
  }
}
