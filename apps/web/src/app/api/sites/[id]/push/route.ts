import { prisma } from "@/lib/prisma";
import { requireAdmin, json, error } from "@/lib/api";
import { canAccessSite } from "@/lib/sites";
import { normalizeOrientation } from "@/lib/orientation";
import { pushPlaylistToScreen } from "@/server/ws-hub";

type Params = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Params) {
  const { user, response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;
  if (!(await canAccessSite(user!, id))) return error("Forbidden", 403);

  const body = await req.json().catch(() => null);
  const playlistId = body?.playlistId ? String(body.playlistId) : null;
  if (!playlistId) return error("playlistId required");
  const orientation = normalizeOrientation(body?.orientation);

  const site = await prisma.site.findUnique({
    where: { id },
    include: { screens: { select: { id: true } } },
  });
  if (!site) return error("Site not found", 404);

  const playlist = await prisma.playlist.findUnique({
    where: { id: playlistId },
    include: { _count: { select: { items: true } } },
  });
  if (!playlist) return error("Playlist not found", 404);
  if (playlist._count.items === 0) {
    return error("Playlist has no media. Add items in Playlists before pushing.", 400);
  }

  if (site.screens.length === 0) return error("Site has no screens", 400);

  for (const screen of site.screens) {
    await prisma.screen.update({
      where: { id: screen.id },
      data: {
        currentPlaylistId: playlistId,
        playlistRevision: { increment: 1 },
        orientation,
      },
    });
    await pushPlaylistToScreen(screen.id);
  }

  return json({
    ok: true,
    siteId: id,
    playlistId,
    orientation,
    pushed: site.screens.length,
  });
}
