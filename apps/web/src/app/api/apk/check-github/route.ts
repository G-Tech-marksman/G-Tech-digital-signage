import { prisma } from "@/lib/prisma";
import { requireAdmin, json, error } from "@/lib/api";
import { publicBaseUrl } from "@/lib/config";

type GhAsset = {
  name: string;
  size: number;
  browser_download_url: string;
};

type GhRelease = {
  tag_name: string;
  name: string;
  body?: string;
  published_at?: string;
  html_url?: string;
  assets: GhAsset[];
};

function parseVersion(tag: string, name: string) {
  const fromTag = tag.match(/(\d+(?:\.\d+)*)/);
  const versionName = fromTag?.[1] || name.replace(/[^\d.]/g, "") || "1.0.0";
  const parts = versionName.split(".").map((n) => Number(n) || 0);
  const versionCode =
    (parts[0] || 0) * 10000 + (parts[1] || 0) * 100 + (parts[2] || 0) || 1;
  return { versionName, versionCode };
}

export async function GET() {
  const { user, response } = await requireAdmin();
  if (response) return response;
  if (user!.role !== "admin") return error("Only admins can check APK updates", 403);

  const repo =
    process.env.SIGNAGE_GIT_URL?.replace(/\.git$/, "").replace(
      "https://github.com/",
      ""
    ) || "G-Tech-marksman/G-Tech-digital-signage";
  const apiBase = `https://api.github.com/repos/${repo}`;
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || "";

  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "gtech-digital-signage",
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const latestRes = await fetch(`${apiBase}/releases/latest`, { headers });
  if (!latestRes.ok) {
    const text = await latestRes.text();
    return error(
      `GitHub release not found (${latestRes.status}). ${text.slice(0, 180)}`,
      404
    );
  }

  const release = (await latestRes.json()) as GhRelease;
  const asset = release.assets.find((a) => a.name.toLowerCase().endsWith(".apk"));
  if (!asset) return error("Latest GitHub release has no .apk asset", 404);

  const { versionName, versionCode } = parseVersion(release.tag_name, release.name);
  const local =
    (await prisma.apkRelease.findFirst({ where: { isLatest: true } })) ||
    (await prisma.apkRelease.findFirst({ orderBy: { versionCode: "desc" } }));

  const updateAvailable = !local || versionCode > local.versionCode || !local.isLatest;

  return json({
    repo,
    updateAvailable,
    github: {
      tag: release.tag_name,
      name: release.name,
      versionName,
      versionCode,
      notes: (release.body || "").slice(0, 2000),
      apkName: asset.name,
      sizeBytes: asset.size,
      publishedAt: release.published_at || null,
      releaseUrl: release.html_url || null,
      downloadUrl: asset.browser_download_url,
    },
    local: local
      ? {
          id: local.id,
          versionName: local.versionName,
          versionCode: local.versionCode,
          sizeBytes: local.sizeBytes,
          isLatest: local.isLatest,
          downloadUrl: `${publicBaseUrl()}/api/apk/${local.id}/download`,
          publishedAt: local.createdAt,
        }
      : null,
  });
}
