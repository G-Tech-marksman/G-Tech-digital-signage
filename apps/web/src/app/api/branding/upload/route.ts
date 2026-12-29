import { randomUUID } from "crypto";
import fs from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import { requireAdmin, json, error } from "@/lib/api";
import { brandingRoot } from "@/lib/config";
import { ensureBranding, toPublicBranding } from "@/lib/branding";

export const runtime = "nodejs";

const KINDS = ["logo", "logoFull", "icon"] as const;
type Kind = (typeof KINDS)[number];

const FIELD: Record<Kind, "logoFile" | "logoFullFile" | "iconFile"> = {
  logo: "logoFile",
  logoFull: "logoFullFile",
  icon: "iconFile",
};

export async function POST(req: Request) {
  const { user, response } = await requireAdmin();
  if (response) return response;
  if (user!.role !== "admin") return error("Only admins can upload branding assets", 403);

  const form = await req.formData();
  const kind = String(form.get("kind") || "") as Kind;
  const file = form.get("file");

  if (!KINDS.includes(kind)) return error("kind must be logo, logoFull, or icon");
  if (!(file instanceof File)) return error("file required");

  const mime = file.type || "";
  const okMime =
    mime.startsWith("image/") ||
    mime === "image/svg+xml" ||
    file.name.toLowerCase().endsWith(".svg");
  if (!okMime) return error("Only image files are allowed (png, jpg, webp, svg, ico)");
  if (file.size > 5 * 1024 * 1024) return error("Max file size is 5MB");

  const ext =
    path.extname(file.name).toLowerCase() ||
    (mime.includes("svg") ? ".svg" : mime.includes("png") ? ".png" : ".img");
  const storedName = `${kind}-${randomUUID()}${ext}`;
  const root = brandingRoot();
  await fs.mkdir(root, { recursive: true });
  const buffer = Buffer.from(await file.arrayBuffer());
  await fs.writeFile(path.join(root, storedName), buffer);

  await ensureBranding();
  const existing = await prisma.branding.findUnique({ where: { id: "default" } });
  const prev = existing?.[FIELD[kind]];
  if (prev) {
    await fs.unlink(path.join(root, prev)).catch(() => undefined);
  }

  const row = await prisma.branding.update({
    where: { id: "default" },
    data: { [FIELD[kind]]: storedName },
  });

  return json(await toPublicBranding(row));
}
