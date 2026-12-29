import { randomUUID } from "crypto";
import fs from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import { requireAdmin, json, error } from "@/lib/api";
import { apkRoot, publicBaseUrl } from "@/lib/config";

function serialize(release: {
  id: string;
  versionName: string;
  versionCode: number;
  filename: string;
  sizeBytes: number;
  notes: string;
  isLatest: boolean;
  createdAt: Date;
}) {
  const base = publicBaseUrl();
  return {
    ...release,
    downloadUrl: `${base}/api/apk/${release.id}/download`,
  };
}

export async function GET() {
  const releases = await prisma.apkRelease.findMany({
    orderBy: { versionCode: "desc" },
  });
  return json(releases.map(serialize));
}

export async function POST(req: Request) {
  const { user, response } = await requireAdmin();
  if (response) return response;
  if (user!.role !== "admin") return error("Only admins can upload APKs", 403);

  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return error("APK file required");
  if (!file.name.toLowerCase().endsWith(".apk") && file.type !== "application/vnd.android.package-archive") {
    return error("Only .apk files are allowed");
  }

  const versionName = String(form.get("versionName") || "").trim();
  const versionCode = Number(form.get("versionCode") || 0);
  const notes = String(form.get("notes") || "").trim();
  if (!versionName) return error("versionName required");
  if (!Number.isInteger(versionCode) || versionCode < 1) {
    return error("versionCode must be a positive integer");
  }

  const exists = await prisma.apkRelease.findUnique({ where: { versionCode } });
  if (exists) return error("versionCode already exists", 409);

  const root = apkRoot();
  await fs.mkdir(root, { recursive: true });
  const storedName = `${versionCode}-${randomUUID()}.apk`;
  const fullPath = path.join(root, storedName);
  const buffer = Buffer.from(await file.arrayBuffer());
  await fs.writeFile(fullPath, buffer);

  const release = await prisma.$transaction(async (tx) => {
    await tx.apkRelease.updateMany({ data: { isLatest: false } });
    return tx.apkRelease.create({
      data: {
        versionName,
        versionCode,
        filename: file.name || storedName,
        storedName,
        sizeBytes: buffer.length,
        notes,
        isLatest: true,
      },
    });
  });

  return json(serialize(release), 201);
}
