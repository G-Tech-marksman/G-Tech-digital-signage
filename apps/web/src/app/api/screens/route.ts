import { prisma } from "@/lib/prisma";
import { requireAdmin, json, error } from "@/lib/api";
import { generatePairingCode } from "@/lib/codes";

export async function GET() {
  const { response } = await requireAdmin();
  if (response) return response;

  const screens = await prisma.screen.findMany({
    orderBy: { createdAt: "desc" },
    include: { currentPlaylist: { select: { id: true, name: true } } },
  });
  return json(screens);
}

export async function POST(req: Request) {
  const { response } = await requireAdmin();
  if (response) return response;

  const body = await req.json().catch(() => null);
  const name = String(body?.name || "").trim() || "New Screen";

  let pairingCode = generatePairingCode();
  for (let i = 0; i < 5; i++) {
    const exists = await prisma.screen.findUnique({ where: { pairingCode } });
    if (!exists) break;
    pairingCode = generatePairingCode();
  }

  const screen = await prisma.screen.create({
    data: {
      name,
      pairingCode,
      status: "unpaired",
    },
  });

  return json(screen, 201);
}

export async function DELETE() {
  return error("Use /api/screens/[id]", 405);
}
