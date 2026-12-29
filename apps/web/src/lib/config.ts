import path from "path";

export function mediaRoot() {
  return process.env.MEDIA_ROOT || path.join(process.cwd(), "media");
}

export function apkRoot() {
  return process.env.APK_ROOT || path.join(process.cwd(), "apks");
}

export function brandingRoot() {
  return process.env.BRANDING_ROOT || path.join(process.cwd(), "branding");
}

export function publicBaseUrl() {
  return (process.env.PUBLIC_BASE_URL || "http://localhost").replace(/\/$/, "");
}

export function jwtSecret() {
  return process.env.JWT_SECRET || "dev-secret-change-me";
}
