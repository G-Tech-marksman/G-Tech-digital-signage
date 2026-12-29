import { prisma } from "@/lib/prisma";
import { json, error } from "@/lib/api";
import { publicBaseUrl } from "@/lib/config";
import { apkKindLabel, normalizeApkKind } from "@/lib/apk";

export async function GET(req: Request) {
  const kind = normalizeApkKind(new URL(req.url).searchParams.get("kind"));

  const latest =
    (await prisma.apkRelease.findFirst({ where: { appKind: kind, isLatest: true } })) ||
    (await prisma.apkRelease.findFirst({
      where: { appKind: kind },
      orderBy: { versionCode: "desc" },
    }));

  if (!latest) return error(`No ${apkKindLabel(kind)} APK published yet`, 404);

  const base = publicBaseUrl();
  return json({
    id: latest.id,
    appKind: kind,
    label: apkKindLabel(kind),
    versionName: latest.versionName,
    versionCode: latest.versionCode,
    notes: latest.notes,
    sizeBytes: latest.sizeBytes,
    filename: latest.filename,
    downloadUrl: `${base}/api/apk/${latest.id}/download`,
    publishedAt: latest.createdAt,
  });
}
