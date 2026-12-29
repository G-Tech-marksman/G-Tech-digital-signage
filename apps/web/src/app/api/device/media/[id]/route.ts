import fs from "fs";
import path from "path";
import { Readable } from "stream";
import { prisma } from "@/lib/prisma";
import { error } from "@/lib/api";
import { mediaRoot } from "@/lib/config";

type Params = { params: Promise<{ id: string }> };

export async function GET(req: Request, { params }: Params) {
  const token = new URL(req.url).searchParams.get("token") || "";
  if (!token) return error("token required", 401);

  const screen = await prisma.screen.findUnique({ where: { deviceToken: token } });
  if (!screen) return error("Unauthorized", 401);

  const { id } = await params;
  const asset = await prisma.mediaAsset.findUnique({ where: { id } });
  if (!asset) return error("Not found", 404);

  const filePath = path.join(mediaRoot(), asset.storedName);
  if (!fs.existsSync(filePath)) return error("File missing", 404);

  const stat = fs.statSync(filePath);
  const nodeStream = fs.createReadStream(filePath);
  const webStream = Readable.toWeb(nodeStream) as ReadableStream;

  return new Response(webStream, {
    headers: {
      "Content-Type": asset.mime,
      "Content-Length": String(stat.size),
      "Cache-Control": "private, max-age=86400",
    },
  });
}
