import { prisma } from "./prisma";

/** Locked fields — never editable via API */
export const ABOUT_FIXED = {
  builtBy: "Rami Ghabboun",
  phone: "+972 546836467",
} as const;

const DEFAULTS = {
  country: "Israel",
  email: "RamiX.Ghabboun@alter.comn",
  company: "",
  website: "",
  linkedin: "",
};

export type AboutPublic = {
  builtBy: string;
  phone: string;
  country: string;
  email: string;
  company: string;
  website: string;
  linkedin: string;
};

export function hrefForOptionalUrl(value: string): string | null {
  const raw = value.trim();
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw)) return raw;
  return `https://${raw}`;
}

export function normalizeOptionalUrl(value: unknown, label: string): string | null {
  if (value == null) return null;
  const trimmed = String(value).trim();
  if (!trimmed) return "";
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const u = new URL(withScheme);
    if (u.protocol !== "http:" && u.protocol !== "https:") {
      throw new Error("bad protocol");
    }
    return u.toString().slice(0, 240);
  } catch {
    throw new Error(`Invalid ${label} URL`);
  }
}

export async function ensureAbout() {
  return prisma.about.upsert({
    where: { id: "default" },
    update: {},
    create: { id: "default", ...DEFAULTS },
  });
}

export async function toPublicAbout(
  row?: Awaited<ReturnType<typeof ensureAbout>> | null
): Promise<AboutPublic> {
  const a = row || (await ensureAbout());
  return {
    builtBy: ABOUT_FIXED.builtBy,
    phone: ABOUT_FIXED.phone,
    country: a.country || DEFAULTS.country,
    email: a.email || DEFAULTS.email,
    company: a.company || "",
    website: a.website || "",
    linkedin: a.linkedin || "",
  };
}