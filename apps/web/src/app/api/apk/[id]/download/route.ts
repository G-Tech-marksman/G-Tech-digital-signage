import fs from "fs";
import path from "path";
import { Readable } from "stream";
import { prisma } from "@/lib/prisma";
import { error } from "@/lib/api";
import { apkRoot } from "@/lib/config";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  const { id } = await params;
  const release = await prisma.apkRelease.findUnique({ where: { id } });
  if (!release) return error("Not found", 404);

  const filePath = path.join(apkRoot(), release.storedName);
  if (!fs.existsSync(filePath)) return error("APK file missing", 404);

  const stat = fs.statSync(filePath);
  const nodeStream = fs.createReadStream(filePath);
  const webStream = Readable.toWeb(nodeStream) as ReadableStream;

  return new Response(webStream, {
    headers: {
      "Content-Type": "application/vnd.android.package-archive",
      "Content-Length": String(stat.size),
      "Content-Disposition": `attachment; filename="${release.filename}"`,
      "Cache-Control": "public, max-age=3600",
    },
  });
}
