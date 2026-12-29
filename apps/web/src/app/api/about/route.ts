import { prisma } from "@/lib/prisma";
import { requireAdmin, json, error } from "@/lib/api";
import { ensureAbout, normalizeOptionalUrl, toPublicAbout } from "@/lib/about";

export async function GET() {
  const { response } = await requireAdmin();
  if (response) return response;
  const row = await ensureAbout();
  return json(await toPublicAbout(row));
}

export async function PUT(req: Request) {
  const { user, response } = await requireAdmin();
  if (response) return response;
  if (user!.role !== "admin") {
    return error("Only admins can edit About details", 403);
  }

  const body = await req.json().catch(() => null);
  await ensureAbout();

  // builtBy and phone are intentionally ignored — locked in code
  const data: {
    country?: string;
    email?: string;
    company?: string;
    website?: string;
    linkedin?: string;
  } = {};

  if (body?.country != null) {
    const country = String(body.country).trim();
    if (!country) return error("Country required");
    data.country = country.slice(0, 80);
  }

  if (body?.email != null) {
    const email = String(body.email).trim();
    if (!email.includes("@")) return error("Invalid email");
    data.email = email.slice(0, 120);
  }

  if (body?.company != null) {
    data.company = String(body.company).trim().slice(0, 120);
  }

  try {
    if (body?.website != null) {
      const website = normalizeOptionalUrl(body.website, "website");
      if (website !== null) data.website = website;
    }
    if (body?.linkedin != null) {
      const linkedin = normalizeOptionalUrl(body.linkedin, "LinkedIn");
      if (linkedin !== null && linkedin !== "") {
        const host = new URL(linkedin).hostname.toLowerCase();
        if (!host.includes("linkedin.com")) {
          return error("LinkedIn URL must be a linkedin.com profile link");
        }
      }
      if (linkedin !== null) data.linkedin = linkedin;
    }
  } catch (e) {
    return error(e instanceof Error ? e.message : "Invalid URL");
  }

  const row = await prisma.about.update({
    where: { id: "default" },
    data,
  });
  return json(await toPublicAbout(row));
}