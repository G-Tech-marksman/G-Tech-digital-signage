import { randomUUID } from "crypto";
import fs from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import { requireAdmin, json, error } from "@/lib/api";
import { apkRoot, publicBaseUrl } from "@/lib/config";
import { apkKindLabel, normalizeApkKind } from "@/lib/apk";

function serialize(release: {
  id: string;
  appKind: string;
  versionName: string;
  versionCode: number;
  filename: string;
  sizeBytes: number;
  notes: string;
  isLatest: boolean;
  createdAt: Date;
}) {
  const base = publicBaseUrl();
  const appKind = normalizeApkKind(release.appKind);
  return {
    ...release,
    appKind,
    label: apkKindLabel(appKind),
    downloadUrl: `${base}/api/apk/${release.id}/download`,
  };
}

export async function GET(req: Request) {
  const kindParam = new URL(req.url).searchParams.get("kind");
  const where = kindParam ? { appKind: normalizeApkKind(kindParam) } : {};
  const releases = await prisma.apkRelease.findMany({
    where,
    orderBy: [{ appKind: "asc" }, { versionCode: "desc" }],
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

  const appKind = normalizeApkKind(form.get("appKind") || form.get("kind"));
  const versionName = String(form.get("versionName") || "").trim();
  const versionCode = Number(form.get("versionCode") || 0);
  const notes = String(form.get("notes") || "").trim();
  if (!versionName) return error("versionName required");
  if (!Number.isInteger(versionCode) || versionCode < 1) {
    return error("versionCode must be a positive integer");
  }

  const exists = await prisma.apkRelease.findUnique({
    where: { appKind_versionCode: { appKind, versionCode } },
  });
  if (exists) return error("versionCode already exists for this app", 409);

  const root = apkRoot();
  await fs.mkdir(root, { recursive: true });
  const storedName = `${appKind}-${versionCode}-${randomUUID()}.apk`;
  const fullPath = path.join(root, storedName);
  const buffer = Buffer.from(await file.arrayBuffer());
  await fs.writeFile(fullPath, buffer);

  const release = await prisma.$transaction(async (tx) => {
    await tx.apkRelease.updateMany({ where: { appKind }, data: { isLatest: false } });
    return tx.apkRelease.create({
      data: {
        appKind,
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
