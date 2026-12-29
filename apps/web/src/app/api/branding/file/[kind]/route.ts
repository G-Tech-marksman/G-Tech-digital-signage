import fs from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { brandingRoot } from "@/lib/config";
import { ensureBranding } from "@/lib/branding";

type Params = { params: Promise<{ kind: string }> };

const FIELD: Record<string, "logoFile" | "logoFullFile" | "iconFile"> = {
  logo: "logoFile",
  logoFull: "logoFullFile",
  icon: "iconFile",
};

function contentType(filename: string) {
  const ext = path.extname(filename).toLowerCase();
  if (ext === ".svg") return "image/svg+xml";
  if (ext === ".png") return "image/png";
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".webp") return "image/webp";
  if (ext === ".ico") return "image/x-icon";
  if (ext === ".gif") return "image/gif";
  return "application/octet-stream";
}

export async function GET(_req: Request, { params }: Params) {
  const { kind } = await params;
  const field = FIELD[kind];
  if (!field) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await ensureBranding();
  const row = await prisma.branding.findUnique({ where: { id: "default" } });
  const stored = row?.[field];
  if (!stored) return NextResponse.json({ error: "Not found" }, { status: 404 });

  try {
    const filePath = path.join(brandingRoot(), stored);
    const buf = await fs.readFile(filePath);
    return new NextResponse(buf, {
      headers: {
        "Content-Type": contentType(stored),
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch {
    return NextResponse.json({ error: "File missing" }, { status: 404 });
  }
}
