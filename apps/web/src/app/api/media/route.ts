import { randomUUID } from "crypto";
import fs from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import { requireAdmin, json, error } from "@/lib/api";
import { mediaRoot } from "@/lib/config";

const ALLOWED: Record<string, { type: "image" | "video"; ext: string }> = {
  "image/jpeg": { type: "image", ext: "jpg" },
  "image/png": { type: "image", ext: "png" },
  "image/webp": { type: "image", ext: "webp" },
  "video/mp4": { type: "video", ext: "mp4" },
};

export async function GET() {
  const { response } = await requireAdmin();
  if (response) return response;
  const assets = await prisma.mediaAsset.findMany({ orderBy: { createdAt: "desc" } });
  return json(assets);
}

export async function POST(req: Request) {
  const { response } = await requireAdmin();
  if (response) return response;

  // Large uploads (media / future zip) are handled by the Node runtime.
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return error("file required");

  const meta = ALLOWED[file.type];
  if (!meta) return error("Only jpg, png, webp, mp4 allowed");

  const root = mediaRoot();
  await fs.mkdir(root, { recursive: true });

  const storedName = `${randomUUID()}.${meta.ext}`;
  const fullPath = path.join(root, storedName);
  const buffer = Buffer.from(await file.arrayBuffer());
  await fs.writeFile(fullPath, buffer);

  const durationRaw = form.get("durationMs");
  const durationMs =
    meta.type === "image"
      ? Number(durationRaw || 10000) || 10000
      : durationRaw
        ? Number(durationRaw)
        : null;

  const asset = await prisma.mediaAsset.create({
    data: {
      type: meta.type,
      filename: file.name || storedName,
      storedName,
      mime: file.type,
      sizeBytes: buffer.length,
      durationMs,
    },
  });

  return json(asset, 201);
}
