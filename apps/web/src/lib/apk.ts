export const APK_KINDS = ["player", "t982", "manager"] as const;
export type ApkKind = (typeof APK_KINDS)[number];

export function normalizeApkKind(value: unknown): ApkKind {
  if (value === "manager") return "manager";
  if (value === "t982") return "t982";
  return "player";
}

export function apkKindLabel(kind: ApkKind) {
  if (kind === "manager") return "Management app";
  if (kind === "t982") return "Player app (T982 — Android 11–14 only)";
  return "Player app";
}

/** Classify a GitHub release asset filename into player / t982 / manager. */
export function detectApkKindFromFilename(filename: string): ApkKind | null {
  const name = filename.toLowerCase();
  if (!name.endsWith(".apk")) return null;
  if (name.includes("manager") || name.includes("management") || name.includes("admin")) {
    return "manager";
  }
  // Dedicated Amlogic T982 build (must run before generic player match)
  if (name.includes("t982")) {
    return "t982";
  }
  if (name.includes("signage") || name.includes("player") || name.includes("altera")) {
    return "player";
  }
  return "player";
}

/**
 * Prefer the real Android versionCode from the release notes
 * ("Player: v1.0.11 (code 12)" / "T982: v1.0.17 (code 18)") so in-app
 * updaters match BuildConfig.VERSION_CODE.
 * Fall back to a derived code from the semver string.
 */
export function parseVersionFromAsset(
  filename: string,
  tag: string,
  releaseName: string,
  releaseBody = "",
  appKind: ApkKind = "player"
) {
  const fromFile =
    filename.match(/[-_]v(\d+(?:\.\d+)*)/i) ||
    filename.match(/v(\d+(?:\.\d+)*)/i);
  const fromTag = tag.match(/(\d+(?:\.\d+)*)/);
  const versionName =
    fromFile?.[1] || fromTag?.[1] || releaseName.replace(/[^\d.]/g, "") || "1.0.0";

  const kindLabel =
    appKind === "manager" ? "Manager" : appKind === "t982" ? "T982" : "Player";
  const fromNotes =
    releaseBody.match(
      new RegExp(`${kindLabel}:\\s*v?[\\d.]+\\s*\\(code\\s*(\\d+)\\)`, "i")
    ) ||
    releaseBody.match(
      new RegExp(`${appKind}[^\\n]*\\(code\\s*(\\d+)\\)`, "i")
    );

  const parts = versionName.split(".").map((n) => Number(n) || 0);
  const derivedCode =
    (parts[0] || 0) * 10000 + (parts[1] || 0) * 100 + (parts[2] || 0) || 1;
  const versionCode = fromNotes?.[1] ? Number(fromNotes[1]) || derivedCode : derivedCode;

  return { versionName, versionCode };
}
