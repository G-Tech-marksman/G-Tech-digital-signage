import { prisma } from "@/lib/prisma";
import { requireAdmin, json, error } from "@/lib/api";
import { publicBaseUrl } from "@/lib/config";
import {
  apkKindLabel,
  detectApkKindFromFilename,
  parseVersionFromAsset,
  type ApkKind,
} from "@/lib/apk";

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
    if (latestRes.status === 403 && /rate limit/i.test(text)) {
      return error(
        token
          ? `GitHub API rate limit exceeded (403). Token may be invalid or exhausted — check GITHUB_TOKEN on the server.`
          : `GitHub API rate limit exceeded (403). Set GITHUB_TOKEN on the server (authenticated requests get a higher limit).`,
        403
      );
    }
    if (!token && (latestRes.status === 401 || latestRes.status === 403)) {
      return error(
        `GitHub request failed (${latestRes.status}). Set GITHUB_TOKEN on the server.`,
        latestRes.status
      );
    }
    return error(
      `GitHub release not found (${latestRes.status}). ${text.slice(0, 180)}`,
      404
    );
  }

  const release = (await latestRes.json()) as GhRelease;
  const byKind = new Map<ApkKind, GhAsset>();
  for (const asset of release.assets) {
    const kind = detectApkKindFromFilename(asset.name);
    if (!kind) continue;
    if (!byKind.has(kind)) byKind.set(kind, asset);
  }
  if (!byKind.size) return error("Latest GitHub release has no .apk asset", 404);

  const apps = [];
  for (const kind of ["player", "t982", "manager"] as ApkKind[]) {
    const asset = byKind.get(kind);
    const local =
      (await prisma.apkRelease.findFirst({ where: { appKind: kind, isLatest: true } })) ||
      (await prisma.apkRelease.findFirst({
        where: { appKind: kind },
        orderBy: { versionCode: "desc" },
      }));

    if (!asset) {
      apps.push({
        appKind: kind,
        label: apkKindLabel(kind),
        updateAvailable: false,
        github: null,
        local: local
          ? {
              id: local.id,
              versionName: local.versionName,
              versionCode: local.versionCode,
              sizeBytes: local.sizeBytes,
              isLatest: local.isLatest,
              downloadUrl: `${publicBaseUrl()}/api/apk/${local.id}/download`,
            }
          : null,
      });
      continue;
    }

    const { versionName, versionCode } = parseVersionFromAsset(
      asset.name,
      release.tag_name,
      release.name,
      release.body || "",
      kind
    );
    const updateAvailable = !local || versionCode > local.versionCode || !local.isLatest;
    apps.push({
      appKind: kind,
      label: apkKindLabel(kind),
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
          }
        : null,
    });
  }

  const player = apps.find((a) => a.appKind === "player");
  return json({
    repo,
    updateAvailable: apps.some((a) => a.updateAvailable),
    apps,
    // Back-compat for Updates page
    github: player?.github || apps.find((a) => a.github)?.github || null,
    local: player?.local || null,
  });
}
