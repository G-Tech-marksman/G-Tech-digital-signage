import { requireAdmin, json, error } from "@/lib/api";
import { updateGithubSettings } from "@/lib/github-settings";
import { startGithubUpdate } from "@/server/update-runner";

export async function POST(req: Request) {
  const { user, response } = await requireAdmin();
  if (response) return response;
  if (user!.role !== "admin") return error("Only admins can update the system", 403);

  const body = await req.json().catch(() => ({}));
  const repoUrl = body?.repoUrl ? String(body.repoUrl) : undefined;
  const branch = body?.branch ? String(body.branch) : undefined;
  const tokenRaw = body?.token;
  const token =
    tokenRaw === undefined || tokenRaw === null ? undefined : String(tokenRaw);

  // Persist editable GitHub settings when the admin starts an update (token optional).
  if (repoUrl || branch || token !== undefined) {
    try {
      await updateGithubSettings({
        site: {
          repoUrl,
          branch,
          // Only overwrite token when a non-empty value is provided.
          token: token && token.trim() ? token : undefined,
        },
      });
    } catch (e) {
      return error(e instanceof Error ? e.message : "Invalid GitHub settings");
    }
  }

  const job = startGithubUpdate({
    repoUrl,
    branch,
    token: token && token.trim() ? token : undefined,
  });

  return json(job, 202);
}
