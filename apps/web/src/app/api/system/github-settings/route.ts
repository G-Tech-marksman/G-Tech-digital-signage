import { requireAdmin, json, error } from "@/lib/api";
import {
  ensureGithubSettings,
  toPublicGithubSettings,
  updateGithubSettings,
} from "@/lib/github-settings";

export async function GET() {
  const { user, response } = await requireAdmin();
  if (response) return response;
  if (user!.role !== "admin") return error("Only admins can view GitHub settings", 403);

  const row = await ensureGithubSettings();
  return json(await toPublicGithubSettings(row));
}

export async function PUT(req: Request) {
  const { user, response } = await requireAdmin();
  if (response) return response;
  if (user!.role !== "admin") return error("Only admins can edit GitHub settings", 403);

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return error("Invalid JSON body");

  try {
    const publicSettings = await updateGithubSettings({
      site: body.site,
      apk: body.apk,
    });
    return json(publicSettings);
  } catch (e) {
    return error(e instanceof Error ? e.message : "Failed to save GitHub settings");
  }
}
