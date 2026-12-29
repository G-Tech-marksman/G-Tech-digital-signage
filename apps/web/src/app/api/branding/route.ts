import { prisma } from "@/lib/prisma";
import { requireAdmin, json, error } from "@/lib/api";
import { ensureBranding, toPublicBranding } from "@/lib/branding";

export async function GET() {
  const row = await ensureBranding();
  return json(await toPublicBranding(row));
}

export async function PUT(req: Request) {
  const { user, response } = await requireAdmin();
  if (response) return response;
  if (user!.role !== "admin") return error("Only admins can edit branding", 403);

  const body = await req.json().catch(() => null);
  await ensureBranding();

  const data: {
    companyName?: string;
    productName?: string;
    tagline?: string;
    accentColor?: string;
    accentColor2?: string;
  } = {};

  if (body?.companyName != null) {
    const v = String(body.companyName).trim();
    if (!v) return error("Company name required");
    data.companyName = v.slice(0, 80);
  }
  if (body?.productName != null) {
    data.productName = String(body.productName).trim().slice(0, 80) || "Digital Signage";
  }
  if (body?.tagline != null) {
    data.tagline = String(body.tagline).trim().slice(0, 200);
  }
  if (body?.accentColor != null) {
    const c = String(body.accentColor).trim();
    if (!/^#[0-9A-Fa-f]{6}$/.test(c)) return error("accentColor must be #RRGGBB");
    data.accentColor = c.toUpperCase();
  }
  if (body?.accentColor2 != null) {
    const c = String(body.accentColor2).trim();
    if (!/^#[0-9A-Fa-f]{6}$/.test(c)) return error("accentColor2 must be #RRGGBB");
    data.accentColor2 = c.toUpperCase();
  }

  const row = await prisma.branding.update({
    where: { id: "default" },
    data,
  });
  return json(await toPublicBranding(row));
}
