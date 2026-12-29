import { prisma } from "@/lib/prisma";
import { requireAdmin, json, error } from "@/lib/api";
import { canAccessSite } from "@/lib/sites";
import { stopPlaybackOnScreen } from "@/server/ws-hub";

type Params = { params: Promise<{ id: string }> };

export async function POST(_req: Request, { params }: Params) {
  const { user, response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;
  if (!(await canAccessSite(user!, id))) return error("Forbidden", 403);

  const site = await prisma.site.findUnique({
    where: { id },
    include: { screens: { select: { id: true } } },
  });
  if (!site) return error("Site not found", 404);

  for (const screen of site.screens) {
    stopPlaybackOnScreen(screen.id);
  }

  return json({ ok: true, siteId: id, stopped: site.screens.length });
}
