import { prisma } from "./prisma";
import { decryptSecret, encryptSecret, maskSecret } from "./secrets";

const DEFAULT_SITE_REPO =
  "https://github.com/G-Tech-marksman/G-Tech-digital-signage.git";
const DEFAULT_APK_REPO = "G-Tech-marksman/G-Tech-digital-signage";
const DEFAULT_BRANCH = "feature/apk-downloads";

export type GithubPathSettingsPublic = {
  repoUrl: string;
  repo: string;
  branch: string;
  tokenConfigured: boolean;
  tokenMasked: string;
  /** True when a saved dashboard token is present (vs env-only fallback). */
  tokenSaved: boolean;
};

export type GithubSettingsPublic = {
  site: GithubPathSettingsPublic;
  apk: GithubPathSettingsPublic;
  updatedAt: string;
};

function envToken() {
  return (process.env.GITHUB_TOKEN || process.env.GH_TOKEN || "").trim();
}

function envSiteRepoUrl() {
  return (process.env.SIGNAGE_GIT_URL || DEFAULT_SITE_REPO).trim() || DEFAULT_SITE_REPO;
}

function envSiteBranch() {
  return (process.env.SIGNAGE_GIT_BRANCH || DEFAULT_BRANCH).trim() || DEFAULT_BRANCH;
}

function envApkRepo() {
  const fromUrl = process.env.SIGNAGE_GIT_URL?.replace(/\.git$/, "").replace(
    "https://github.com/",
    ""
  );
  return (fromUrl || DEFAULT_APK_REPO).trim() || DEFAULT_APK_REPO;
}

/** Accept owner/repo or https://github.com/owner/repo(.git) → normalized forms. */
export function normalizeGithubRepo(input: string): { repoUrl: string; ownerRepo: string } {
  let s = input.trim().replace(/\.git$/i, "");
  if (!s) {
    return { repoUrl: DEFAULT_SITE_REPO, ownerRepo: DEFAULT_APK_REPO };
  }
  s = s.replace(/^git@github\.com:/i, "https://github.com/");
  if (/^https?:\/\/github\.com\//i.test(s)) {
    const ownerRepo = s.replace(/^https?:\/\/github\.com\//i, "").replace(/\/+$/, "");
    if (!/^[^/]+\/[^/]+$/.test(ownerRepo)) {
      throw new Error("GitHub repo must look like owner/repo or a github.com URL");
    }
    return {
      repoUrl: `https://github.com/${ownerRepo}.git`,
      ownerRepo,
    };
  }
  const ownerRepo = s.replace(/^\/+|\/+$/g, "");
  if (!/^[^/]+\/[^/]+$/.test(ownerRepo)) {
    throw new Error("GitHub repo must look like owner/repo or a github.com URL");
  }
  return {
    repoUrl: `https://github.com/${ownerRepo}.git`,
    ownerRepo,
  };
}

export async function ensureGithubSettings() {
  const existing = await prisma.githubSettings.findUnique({ where: { id: "default" } });
  if (existing) return existing;
  return prisma.githubSettings.create({
    data: {
      id: "default",
      siteRepoUrl: envSiteRepoUrl(),
      siteBranch: envSiteBranch(),
      siteTokenEnc: "",
      apkRepo: envApkRepo(),
      apkBranch: envSiteBranch(),
      apkTokenEnc: "",
    },
  });
}

function resolveToken(enc: string): { plain: string; saved: boolean } {
  const saved = decryptSecret(enc);
  if (saved) return { plain: saved, saved: true };
  const fromEnv = envToken();
  return { plain: fromEnv, saved: false };
}

export async function toPublicGithubSettings(
  row?: Awaited<ReturnType<typeof ensureGithubSettings>> | null
): Promise<GithubSettingsPublic> {
  const s = row || (await ensureGithubSettings());
  const siteNorm = normalizeGithubRepo(s.siteRepoUrl || envSiteRepoUrl());
  const apkNorm = normalizeGithubRepo(s.apkRepo || envApkRepo());
  const siteToken = resolveToken(s.siteTokenEnc);
  const apkToken = resolveToken(s.apkTokenEnc);

  return {
    site: {
      repoUrl: siteNorm.repoUrl,
      repo: siteNorm.ownerRepo,
      branch: (s.siteBranch || envSiteBranch()).trim() || DEFAULT_BRANCH,
      tokenConfigured: Boolean(siteToken.plain),
      tokenMasked: maskSecret(siteToken.plain),
      tokenSaved: siteToken.saved,
    },
    apk: {
      repoUrl: apkNorm.repoUrl,
      repo: apkNorm.ownerRepo,
      branch: (s.apkBranch || envSiteBranch()).trim() || DEFAULT_BRANCH,
      tokenConfigured: Boolean(apkToken.plain),
      tokenMasked: maskSecret(apkToken.plain),
      tokenSaved: apkToken.saved,
    },
    updatedAt: s.updatedAt.toISOString(),
  };
}

export type GithubPathRuntime = {
  repoUrl: string;
  ownerRepo: string;
  branch: string;
  token: string;
};

/** Runtime credentials for the site/system updater (never expose via API). */
export async function getSiteGithubRuntime(): Promise<GithubPathRuntime> {
  const s = await ensureGithubSettings();
  const norm = normalizeGithubRepo(s.siteRepoUrl || envSiteRepoUrl());
  return {
    repoUrl: norm.repoUrl,
    ownerRepo: norm.ownerRepo,
    branch: (s.siteBranch || envSiteBranch()).trim() || DEFAULT_BRANCH,
    token: resolveToken(s.siteTokenEnc).plain,
  };
}

/** Runtime credentials for APK GitHub check/sync (never expose via API). */
export async function getApkGithubRuntime(): Promise<GithubPathRuntime> {
  const s = await ensureGithubSettings();
  const norm = normalizeGithubRepo(s.apkRepo || envApkRepo());
  return {
    repoUrl: norm.repoUrl,
    ownerRepo: norm.ownerRepo,
    branch: (s.apkBranch || envSiteBranch()).trim() || DEFAULT_BRANCH,
    token: resolveToken(s.apkTokenEnc).plain,
  };
}

export type GithubPathUpdateInput = {
  repoUrl?: string;
  repo?: string;
  branch?: string;
  /**
   * undefined = leave unchanged;
   * "" or null = clear saved token (env fallback remains);
   * non-empty = replace saved token.
   */
  token?: string | null;
};

function applyTokenUpdate(token: string | null | undefined): string | undefined {
  if (token === undefined) return undefined;
  if (token === null || String(token).trim() === "") return "";
  // Ignore masked placeholders pasted back from the UI
  const trimmed = String(token).trim();
  if (/^•+$/.test(trimmed) || trimmed.includes("••••")) return undefined;
  return encryptSecret(trimmed);
}

export async function updateGithubSettings(input: {
  site?: GithubPathUpdateInput;
  apk?: GithubPathUpdateInput;
}) {
  await ensureGithubSettings();
  const data: {
    siteRepoUrl?: string;
    siteBranch?: string;
    siteTokenEnc?: string;
    apkRepo?: string;
    apkBranch?: string;
    apkTokenEnc?: string;
  } = {};

  if (input.site) {
    const rawRepo = input.site.repoUrl ?? input.site.repo;
    if (rawRepo != null) {
      const norm = normalizeGithubRepo(String(rawRepo));
      data.siteRepoUrl = norm.repoUrl;
    }
    if (input.site.branch != null) {
      const branch = String(input.site.branch).trim();
      if (!branch) throw new Error("Site branch is required");
      data.siteBranch = branch.slice(0, 200);
    }
    const enc = applyTokenUpdate(input.site.token);
    if (enc !== undefined) data.siteTokenEnc = enc;
  }

  if (input.apk) {
    const rawRepo = input.apk.repoUrl ?? input.apk.repo;
    if (rawRepo != null) {
      const norm = normalizeGithubRepo(String(rawRepo));
      data.apkRepo = norm.ownerRepo;
    }
    if (input.apk.branch != null) {
      const branch = String(input.apk.branch).trim();
      if (!branch) throw new Error("APK branch is required");
      data.apkBranch = branch.slice(0, 200);
    }
    const enc = applyTokenUpdate(input.apk.token);
    if (enc !== undefined) data.apkTokenEnc = enc;
  }

  const row = await prisma.githubSettings.update({
    where: { id: "default" },
    data,
  });
  return toPublicGithubSettings(row);
}
