import { prisma } from "@/lib/prisma";
import { json, error } from "@/lib/api";
import { buildPlaylistPayload } from "@/server/ws-hub";

export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token") || "";
  if (!token) return error("token required", 401);

  const screen = await prisma.screen.findUnique({ where: { deviceToken: token } });
  if (!screen) return error("Unauthorized", 401);

  const payload = await buildPlaylistPayload(screen.id);
  return json(payload);
}
