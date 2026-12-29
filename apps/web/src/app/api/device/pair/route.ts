import { prisma } from "@/lib/prisma";
import { json, error } from "@/lib/api";
import { generateDeviceToken } from "@/lib/codes";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const code = String(body?.code || "")
    .trim()
    .toUpperCase();
  const deviceName = body?.deviceName ? String(body.deviceName).trim() : null;

  if (!code || code.length < 4) return error("Invalid pairing code");

  const screen = await prisma.screen.findUnique({ where: { pairingCode: code } });
  if (!screen) return error("Invalid pairing code", 404);
  if (screen.deviceToken) return error("Code already used — reset pairing in dashboard", 409);

  const deviceToken = generateDeviceToken();
  const updated = await prisma.screen.update({
    where: { id: screen.id },
    data: {
      deviceToken,
      pairingCode: null,
      status: "offline",
      name: deviceName || screen.name,
    },
  });

  return json({
    screenId: updated.id,
    name: updated.name,
    deviceToken,
  });
}
