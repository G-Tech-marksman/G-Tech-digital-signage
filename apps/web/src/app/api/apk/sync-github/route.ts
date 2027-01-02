import { randomUUID } from "crypto";
import fs from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import { requireAdmin, json, error } from "@/lib/api";
import { apkRoot, publicBaseUrl } from "@/lib/config";
import { getApkGithubRuntime, updateGithubSettings } from "@/lib/github-settings";
import {
  apkKindLabel,
  detectApkKindFromFilename,
  normalizeApkKind,
  parseVersionFromAsset,
  type ApkKind,
} from "@/lib/apk";

type GhAsset = {
  name: string;
  size: number;
  browser_download_url: string;
  content_type?: string;
};

type GhRelease = {
  tag_name: string;
  name: string;
  body?: string;
  assets: GhAsset[];
};

async function syncAsset(
  asset: GhAsset,
  appKind: ApkKind,
  release: GhRelease,
  token: string
) {
  const { versionName, versionCode } = parseVersionFromAsset(
    asset.name,
    release.tag_name,
    release.name,
    release.body || "",
    appKind
  );

  const existing = await prisma.apkRelease.findUnique({
    where: { appKind_versionCode: { appKind, versionCode } },
  });
  if (existing?.isLatest && existing.sizeBytes === asset.size) {
    return {
      synced: false as const,
      appKind,
      message: `${apkKindLabel(appKind)} already on latest v${versionName}`,
      release: {
        ...existing,
        appKind,
        downloadUrl: `${publicBaseUrl()}/api/apk/${existing.id}/download`,
      },
    };
  }

  const apkRes = await fetch(asset.browser_download_url, {
    headers: token
      ? { Authorization: `Bearer ${token}`, Accept: "application/octet-stream" }
      : { Accept: "application/octet-stream" },
    redirect: "follow",
  });
  if (!apkRes.ok) {
    throw new Error(`Failed to download ${asset.name} from GitHub (${apkRes.status})`);
  }

  const buffer = Buffer.from(await apkRes.arrayBuffer());
  const root = apkRoot();
  await fs.mkdir(root, { recursive: true });
  const storedName = `${appKind}-${versionCode}-${randomUUID()}.apk`;
  await fs.writeFile(path.join(root, storedName), buffer);

  const saved = await prisma.$transaction(async (tx) => {
    await tx.apkRelease.updateMany({ where: { appKind }, data: { isLatest: false } });
    if (existing) {
      return tx.apkRelease.update({
        where: { id: existing.id },
        data: {
          versionName,
          filename: asset.name,
          storedName,
          sizeBytes: buffer.length,
          notes: (release.body || "").slice(0, 2000),
          isLatest: true,
        },
      });
    }
    return tx.apkRelease.create({
      data: {
        appKind,
        versionName,
        versionCode,
        filename: asset.name,
        storedName,
        sizeBytes: buffer.length,
        notes: (release.body || `Synced from GitHub ${release.tag_name}`).slice(0, 2000),
        isLatest: true,
      },
    });
  });

  return {
    synced: true as const,
    appKind,
    message: `Synced ${apkKindLabel(appKind)} v${versionName}`,
    release: {
      ...saved,
      appKind,
      downloadUrl: `${publicBaseUrl()}/api/apk/${saved.id}/download`,
    },
  };
}

export async function POST(req: Request) {
  const { user, response } = await requireAdmin();
  if (response) return response;
  if (user!.role !== "admin") return error("Only admins can sync APKs", 403);

  const wantedKind = (() => {
    try {
      const urlKind = new URL(req.url).searchParams.get("kind");
      if (urlKind) return normalizeApkKind(urlKind);
    } catch {
      // ignore
    }
    return null;
  })();

  const body = await req.json().catch(() => ({} as Record<string, unknown>));
  const bodyRepo =
    body?.repoUrl != null
      ? String(body.repoUrl)
      : body?.repo != null
        ? String(body.repo)
        : undefined;
  const bodyBranch = body?.branch != null ? String(body.branch) : undefined;
  const bodyToken =
    body?.token === undefined || body?.token === null ? undefined : String(body.token);

  if (bodyRepo || bodyBranch || (bodyToken && bodyToken.trim())) {
    try {
      await updateGithubSettings({
        apk: {
          repoUrl: bodyRepo,
          branch: bodyBranch,
          token: bodyToken && bodyToken.trim() ? bodyToken : undefined,
        },
      });
    } catch (e) {
      return error(e instanceof Error ? e.message : "Invalid GitHub settings");
    }
  }

  const gh = await getApkGithubRuntime();
  const repo = gh.ownerRepo;
  const apiBase = `https://api.github.com/repos/${repo}`;
  const token = (bodyToken && bodyToken.trim()) || gh.token;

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
      `GitHub release not found (${latestRes.status}). Build/publish an APK release first. ${text.slice(0, 180)}`,
      404
    );
  }

  const release = (await latestRes.json()) as GhRelease;
  const apkAssets = release.assets.filter((a) => a.name.toLowerCase().endsWith(".apk"));
  if (!apkAssets.length) return error("Latest GitHub release has no .apk asset", 404);

  const byKind = new Map<ApkKind, GhAsset>();
  for (const asset of apkAssets) {
    const kind = detectApkKindFromFilename(asset.name);
    if (!kind) continue;
    if (wantedKind && kind !== wantedKind) continue;
    // Prefer more specific manager names; first player otherwise
    if (!byKind.has(kind)) byKind.set(kind, asset);
  }

  if (!byKind.size) {
    return error(
      wantedKind
        ? `No ${apkKindLabel(wantedKind)} APK asset found in the latest GitHub release`
        : "No recognizable player/manager APK assets in the latest GitHub release",
      404
    );
  }

  try {
    const results = [];
    for (const [kind, asset] of byKind) {
      results.push(await syncAsset(asset, kind, release, token));
    }
    const syncedAny = results.some((r) => r.synced);
    return json({
      synced: syncedAny,
      message: results.map((r) => r.message).join(" · "),
      results,
      release: results.find((r) => r.appKind === "player")?.release || results[0]?.release,
    });
  } catch (err) {
    return error(err instanceof Error ? err.message : "GitHub sync failed", 502);
  }
}
