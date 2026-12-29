import { prisma } from "./prisma";
import { publicBaseUrl } from "./config";

export type BrandingPublic = {
  companyName: string;
  productName: string;
  tagline: string;
  accentColor: string;
  accentColor2: string;
  logoUrl: string;
  logoFullUrl: string;
  iconUrl: string;
};

const DEFAULTS = {
  companyName: "Altera Corp",
  productName: "Digital Signage",
  tagline: "Sign in to push content to your screens.",
  accentColor: "#2D9CDB",
  accentColor2: "#7CC4F0",
};

export async function ensureBranding() {
  return prisma.branding.upsert({
    where: { id: "default" },
    update: {},
    create: { id: "default", ...DEFAULTS },
  });
}

export async function getBrandingRecord() {
  return ensureBranding();
}

export async function toPublicBranding(
  row?: Awaited<ReturnType<typeof ensureBranding>> | null
): Promise<BrandingPublic> {
  const b = row || (await ensureBranding());
  const base = publicBaseUrl();
  const bust = b.updatedAt ? `?v=${b.updatedAt.getTime()}` : "";
  return {
    companyName: b.companyName || DEFAULTS.companyName,
    productName: b.productName || DEFAULTS.productName,
    tagline: b.tagline || DEFAULTS.tagline,
    accentColor: b.accentColor || DEFAULTS.accentColor,
    accentColor2: b.accentColor2 || DEFAULTS.accentColor2,
    logoUrl: b.logoFile ? `${base}/api/branding/file/logo${bust}` : `/logo.png${bust}`,
    logoFullUrl: b.logoFullFile
      ? `${base}/api/branding/file/logoFull${bust}`
      : `/logo-full.png${bust}`,
    iconUrl: b.iconFile ? `${base}/api/branding/file/icon${bust}` : `/icon.png${bust}`,
  };
}
