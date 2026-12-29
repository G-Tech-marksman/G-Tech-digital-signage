import { randomUUID } from "crypto";
import fs from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import { requireAdmin, json, error } from "@/lib/api";
import { apkRoot, publicBaseUrl } from "@/lib/config";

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

function parseVersion(tag: string, name: string) {
  const fromTag = tag.match(/(\d+(?:\.\d+)*)/);
  const versionName = fromTag?.[1] || name.replace(/[^\d.]/g, "") || "1.0.0";
  const parts = versionName.split(".").map((n) => Number(n) || 0);
  const versionCode =
    (parts[0] || 0) * 10000 + (parts[1] || 0) * 100 + (parts[2] || 0) || 1;
  return { versionName, versionCode };
}

export async function POST() {
  const { user, response } = await requireAdmin();
  if (response) return response;
  if (user!.role !== "admin") return error("Only admins can sync APKs", 403);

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
      `GitHub release not found (${latestRes.status}). Build/publish an APK release first. ${text.slice(0, 180)}`,
      404
    );
  }

  const release = (await latestRes.json()) as GhRelease;
  const asset = release.assets.find((a) => a.name.toLowerCase().endsWith(".apk"));
  if (!asset) return error("Latest GitHub release has no .apk asset", 404);

  const { versionName, versionCode } = parseVersion(release.tag_name, release.name);

  const existing = await prisma.apkRelease.findUnique({ where: { versionCode } });
  if (existing?.isLatest) {
    return json({
      synced: false,
      message: `Already on latest v${versionName}`,
      release: {
        ...existing,
        downloadUrl: `${publicBaseUrl()}/api/apk/${existing.id}/download`,
      },
    });
  }

  const apkRes = await fetch(asset.browser_download_url, {
    headers: token
      ? { Authorization: `Bearer ${token}`, Accept: "application/octet-stream" }
      : { Accept: "application/octet-stream" },
    redirect: "follow",
  });
  if (!apkRes.ok) return error(`Failed to download APK from GitHub (${apkRes.status})`, 502);

  const buffer = Buffer.from(await apkRes.arrayBuffer());
  const root = apkRoot();
  await fs.mkdir(root, { recursive: true });
  const storedName = `${versionCode}-${randomUUID()}.apk`;
  await fs.writeFile(path.join(root, storedName), buffer);

  const saved = await prisma.$transaction(async (tx) => {
    await tx.apkRelease.updateMany({ data: { isLatest: false } });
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

  return json({
    synced: true,
    message: `Synced v${versionName} from GitHub`,
    release: {
      ...saved,
      downloadUrl: `${publicBaseUrl()}/api/apk/${saved.id}/download`,
    },
  });
}
