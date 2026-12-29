import { prisma } from "@/lib/prisma";
import { requireAdmin, json, error } from "@/lib/api";
import { canAccessScreen } from "@/lib/sites";
import { stopPlaybackOnScreen } from "@/server/ws-hub";

type Params = { params: Promise<{ id: string }> };

export async function POST(_req: Request, { params }: Params) {
  const { user, response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;

  const screen = await prisma.screen.findUnique({ where: { id } });
  if (!screen) return error("Screen not found", 404);
  if (!(await canAccessScreen(user!, screen))) return error("Forbidden", 403);

  stopPlaybackOnScreen(id);
  return json({ ok: true, screenId: id, status: "stopped" });
}
