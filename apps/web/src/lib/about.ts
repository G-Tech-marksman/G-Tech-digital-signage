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
};

export type AboutPublic = {
  builtBy: string;
  phone: string;
  country: string;
  email: string;
  company: string;
};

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
  };
}
