import { requireAdmin, json, error } from "@/lib/api";
import { startGithubUpdate } from "@/server/update-runner";

export async function POST(req: Request) {
  const { user, response } = await requireAdmin();
  if (response) return response;
  if (user!.role !== "admin") return error("Only admins can update the system", 403);

  const body = await req.json().catch(() => ({}));
  const job = startGithubUpdate({
    repoUrl: body?.repoUrl ? String(body.repoUrl) : undefined,
    branch: body?.branch ? String(body.branch) : undefined,
  });

  return json(job, 202);
}
