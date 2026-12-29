import { prisma } from "@/lib/prisma";
import { json, error } from "@/lib/api";
import { publicBaseUrl } from "@/lib/config";

export async function GET() {
  const latest =
    (await prisma.apkRelease.findFirst({ where: { isLatest: true } })) ||
    (await prisma.apkRelease.findFirst({ orderBy: { versionCode: "desc" } }));

  if (!latest) return error("No APK published yet", 404);

  const base = publicBaseUrl();
  return json({
    id: latest.id,
    versionName: latest.versionName,
    versionCode: latest.versionCode,
    notes: latest.notes,
    sizeBytes: latest.sizeBytes,
    filename: latest.filename,
    downloadUrl: `${base}/api/apk/${latest.id}/download`,
    publishedAt: latest.createdAt,
  });
}
