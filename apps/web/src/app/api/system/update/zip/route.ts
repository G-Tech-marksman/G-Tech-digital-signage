import { randomUUID } from "crypto";
import fs from "fs";
import path from "path";
import { requireAdmin, json, error } from "@/lib/api";
import { startZipUpdate, updatesRoot } from "@/server/update-runner";

export async function POST(req: Request) {
  const { user, response } = await requireAdmin();
  if (response) return response;
  if (user!.role !== "admin") return error("Only admins can update the system", 403);

  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return error("ZIP file required");
  if (!file.name.toLowerCase().endsWith(".zip")) return error("Only .zip files are allowed");

  const dir = path.join(updatesRoot(), "incoming");
  fs.mkdirSync(dir, { recursive: true });
  const zipPath = path.join(dir, `${randomUUID()}.zip`);
  const buffer = Buffer.from(await file.arrayBuffer());
  fs.writeFileSync(zipPath, buffer);

  const job = startZipUpdate(zipPath);
  return json(job, 202);
}
