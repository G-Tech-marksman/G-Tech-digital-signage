export const APK_KINDS = ["player", "manager"] as const;
export type ApkKind = (typeof APK_KINDS)[number];

export function normalizeApkKind(value: unknown): ApkKind {
  return value === "manager" ? "manager" : "player";
}

export function apkKindLabel(kind: ApkKind) {
  return kind === "manager" ? "Management app" : "Player app";
}

/** Classify a GitHub release asset filename into player / manager. */
export function detectApkKindFromFilename(filename: string): ApkKind | null {
  const name = filename.toLowerCase();
  if (!name.endsWith(".apk")) return null;
  if (name.includes("manager") || name.includes("management") || name.includes("admin")) {
    return "manager";
  }
  if (name.includes("signage") || name.includes("player") || name.includes("altera")) {
    return "player";
  }
  return "player";
}

export function parseVersionFromAsset(filename: string, tag: string, releaseName: string) {
  // Prefer "-v1.2.3" / "_v1.2.3" in the filename so prefixes like "Corp" don't steal digits.
  const fromFile =
    filename.match(/[-_]v(\d+(?:\.\d+)*)/i) ||
    filename.match(/v(\d+(?:\.\d+)*)/i);
  const fromTag = tag.match(/(\d+(?:\.\d+)*)/);
  const versionName =
    fromFile?.[1] || fromTag?.[1] || releaseName.replace(/[^\d.]/g, "") || "1.0.0";
  const parts = versionName.split(".").map((n) => Number(n) || 0);
  const versionCode =
    (parts[0] || 0) * 10000 + (parts[1] || 0) * 100 + (parts[2] || 0) || 1;
  return { versionName, versionCode };
}
