import { prisma } from "@/lib/prisma";
import { requireAdmin, json, error } from "@/lib/api";
import { generatePairingCode } from "@/lib/codes";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  const { response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;

  const screen = await prisma.screen.findUnique({
    where: { id },
    include: { currentPlaylist: { select: { id: true, name: true } } },
  });
  if (!screen) return error("Not found", 404);
  return json(screen);
}

export async function PATCH(req: Request, { params }: Params) {
  const { response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;
  const body = await req.json().catch(() => null);

  const data: { name?: string; pairingCode?: string | null; deviceToken?: string | null; status?: string } = {};
  if (body?.name) data.name = String(body.name).trim();
  if (body?.resetPairing) {
    data.pairingCode = generatePairingCode();
    data.deviceToken = null;
    data.status = "unpaired";
  }

  try {
    const screen = await prisma.screen.update({ where: { id }, data });
    return json(screen);
  } catch {
    return error("Not found", 404);
  }
}

export async function DELETE(_req: Request, { params }: Params) {
  const { response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;
  try {
    await prisma.screen.delete({ where: { id } });
    return json({ ok: true });
  } catch {
    return error("Not found", 404);
  }
}
