import { prisma } from "@/lib/prisma";
import { requireAdmin, json, error } from "@/lib/api";
import { canAccessScreen } from "@/lib/sites";
import { normalizeOrientation } from "@/lib/orientation";
import { pushPlaylistToScreen } from "@/server/ws-hub";

type Params = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Params) {
  const { user, response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;
  const body = await req.json().catch(() => null);
  const playlistId = body?.playlistId ? String(body.playlistId) : null;
  const push = body?.push !== false;

  const playlist = playlistId
    ? await prisma.playlist.findUnique({
        where: { id: playlistId },
        include: { _count: { select: { items: true } } },
      })
    : null;
  if (playlistId && !playlist) return error("Playlist not found", 404);
  if (playlist && playlist._count.items === 0) {
    return error("Playlist has no media. Add items in Playlists before pushing.", 400);
  }

  const screen = await prisma.screen.findUnique({ where: { id } });
  if (!screen) return error("Screen not found", 404);
  if (!(await canAccessScreen(user!, screen))) return error("Forbidden", 403);

  const orientation =
    body?.orientation != null
      ? normalizeOrientation(body.orientation)
      : normalizeOrientation((screen as { orientation?: string }).orientation);

  const updated = await prisma.screen.update({
    where: { id },
    data: {
      currentPlaylistId: playlistId,
      playlistRevision: { increment: 1 },
      orientation,
    },
    include: {
      currentPlaylist: { select: { id: true, name: true } },
      site: { select: { id: true, name: true } },
    },
  });

  if (push) {
    await pushPlaylistToScreen(id);
  }

  return json(updated);
}
