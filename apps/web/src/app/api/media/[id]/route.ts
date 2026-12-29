import fs from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import { requireAdmin, json, error } from "@/lib/api";
import { mediaRoot } from "@/lib/config";

type Params = { params: Promise<{ id: string }> };

export async function DELETE(_req: Request, { params }: Params) {
  const { response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;

  const asset = await prisma.mediaAsset.findUnique({ where: { id } });
  if (!asset) return error("Not found", 404);

  await prisma.playlistItem.deleteMany({ where: { mediaId: id } });
  await prisma.mediaAsset.delete({ where: { id } });

  try {
    await fs.unlink(path.join(mediaRoot(), asset.storedName));
  } catch {
    // ignore missing file
  }

  return json({ ok: true });
}
