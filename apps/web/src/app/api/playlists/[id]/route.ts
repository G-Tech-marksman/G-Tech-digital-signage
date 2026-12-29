import { prisma } from "@/lib/prisma";
import { requireAdmin, json, error } from "@/lib/api";
import { normalizeOrientation } from "@/lib/orientation";
import { pushPlaylistToScreen } from "@/server/ws-hub";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  const { response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;

  const playlist = await prisma.playlist.findUnique({
    where: { id },
    include: {
      items: { orderBy: { position: "asc" }, include: { media: true } },
      screens: { select: { id: true, name: true } },
    },
  });
  if (!playlist) return error("Not found", 404);
  return json(playlist);
}

export async function PUT(req: Request, { params }: Params) {
  const { response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;
  const body = await req.json().catch(() => null);

  const existing = await prisma.playlist.findUnique({ where: { id } });
  if (!existing) return error("Not found", 404);

  const name = body?.name ? String(body.name).trim() : existing.name;
  const items: Array<{ mediaId: string; durationMs?: number }> = Array.isArray(body?.items)
    ? body.items
    : null;

  if (items) {
    for (const item of items) {
      const media = await prisma.mediaAsset.findUnique({ where: { id: item.mediaId } });
      if (!media) return error(`Media not found: ${item.mediaId}`);
    }
  }

  const playlist = await prisma.$transaction(async (tx) => {
    if (items) {
      await tx.playlistItem.deleteMany({ where: { playlistId: id } });
      await tx.playlistItem.createMany({
        data: items.map((item, index) => ({
          playlistId: id,
          mediaId: item.mediaId,
          position: index,
          durationMs: item.durationMs ?? 10000,
        })),
      });
    }

    return tx.playlist.update({
      where: { id },
      data: { name },
      include: {
        items: { orderBy: { position: "asc" }, include: { media: true } },
        screens: { select: { id: true } },
      },
    });
  });

  const bump = body?.push === true;
  if (bump) {
    const orientation =
      body?.orientation != null ? normalizeOrientation(body.orientation) : null;
    for (const screen of playlist.screens) {
      await prisma.screen.update({
        where: { id: screen.id },
        data: {
          playlistRevision: { increment: 1 },
          ...(orientation ? { orientation } : {}),
        },
      });
      await pushPlaylistToScreen(screen.id);
    }
  }

  return json(playlist);
}

export async function DELETE(_req: Request, { params }: Params) {
  const { response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;
  try {
    await prisma.playlist.delete({ where: { id } });
    return json({ ok: true });
  } catch {
    return error("Not found", 404);
  }
}
