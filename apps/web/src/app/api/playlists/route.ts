import { prisma } from "@/lib/prisma";
import { requireAdmin, json, error } from "@/lib/api";

export async function GET() {
  const { response } = await requireAdmin();
  if (response) return response;

  const playlists = await prisma.playlist.findMany({
    orderBy: { updatedAt: "desc" },
    include: {
      items: {
        orderBy: { position: "asc" },
        include: { media: true },
      },
      _count: { select: { screens: true } },
    },
  });
  return json(playlists);
}

export async function POST(req: Request) {
  const { response } = await requireAdmin();
  if (response) return response;

  const body = await req.json().catch(() => null);
  const name = String(body?.name || "").trim() || "New Playlist";
  const items: Array<{ mediaId: string; durationMs?: number }> = Array.isArray(body?.items)
    ? body.items
    : [];

  for (const item of items) {
    const media = await prisma.mediaAsset.findUnique({ where: { id: item.mediaId } });
    if (!media) return error(`Media not found: ${item.mediaId}`);
  }

  const playlist = await prisma.playlist.create({
    data: {
      name,
      items: {
        create: items.map((item, index) => ({
          mediaId: item.mediaId,
          position: index,
          durationMs: item.durationMs ?? 10000,
        })),
      },
    },
    include: {
      items: {
        orderBy: { position: "asc" },
        include: { media: true },
      },
    },
  });

  return json(playlist, 201);
}
