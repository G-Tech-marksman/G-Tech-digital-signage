import fs from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import { requireAdmin, json, error } from "@/lib/api";
import { apkRoot } from "@/lib/config";

type Params = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Params) {
  const { user, response } = await requireAdmin();
  if (response) return response;
  if (user!.role !== "admin") return error("Only admins can manage APKs", 403);

  const body = await req.json().catch(() => null);
  const { id } = await params;
  if (body?.action !== "setLatest") return error("Unsupported action");

  const release = await prisma.apkRelease.findUnique({ where: { id } });
  if (!release) return error("Not found", 404);

  await prisma.$transaction([
    prisma.apkRelease.updateMany({
      where: { appKind: release.appKind },
      data: { isLatest: false },
    }),
    prisma.apkRelease.update({ where: { id }, data: { isLatest: true } }),
  ]);

  return json({ ok: true });
}

export async function DELETE(_req: Request, { params }: Params) {
  const { user, response } = await requireAdmin();
  if (response) return response;
  if (user!.role !== "admin") return error("Only admins can delete APKs", 403);

  const { id } = await params;
  const release = await prisma.apkRelease.findUnique({ where: { id } });
  if (!release) return error("Not found", 404);

  await prisma.apkRelease.delete({ where: { id } });
  try {
    await fs.unlink(path.join(apkRoot(), release.storedName));
  } catch {
    // ignore
  }

  if (release.isLatest) {
    const next = await prisma.apkRelease.findFirst({
      where: { appKind: release.appKind },
      orderBy: { versionCode: "desc" },
    });
    if (next) {
      await prisma.apkRelease.update({ where: { id: next.id }, data: { isLatest: true } });
    }
  }

  return json({ ok: true });
}
