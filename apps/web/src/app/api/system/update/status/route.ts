import fs from "fs";
import path from "path";
import { requireAdmin, json, error } from "@/lib/api";
import { getJob, listJobs, updatesRoot } from "@/server/update-runner";

export async function GET(req: Request) {
  const { response } = await requireAdmin();
  if (response) return response;

  const id = new URL(req.url).searchParams.get("id");
  if (id) {
    const mem = getJob(id);
    if (mem) return json(mem);
    const file = path.join(updatesRoot(), `${id}.json`);
    if (fs.existsSync(file)) {
      return json(JSON.parse(fs.readFileSync(file, "utf8")));
    }
    return error("Job not found", 404);
  }

  const latestPath = path.join(updatesRoot(), "latest.json");
  const latest = fs.existsSync(latestPath)
    ? JSON.parse(fs.readFileSync(latestPath, "utf8"))
    : listJobs()[0] || null;

  return json({ latest, jobs: listJobs().slice(0, 10) });
}
