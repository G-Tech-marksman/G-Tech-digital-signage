import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { getSiteGithubRuntime } from "@/lib/github-settings";

export type UpdateJob = {
  id: string;
  source: "github" | "zip";
  status: "queued" | "running" | "done" | "error";
  phase: string;
  percent: number;
  message: string;
  log: string[];
  startedAt: string;
  finishedAt?: string;
};

const globalJobs = globalThis as unknown as {
  __signageUpdateJobs?: Map<string, UpdateJob>;
};

function jobs() {
  if (!globalJobs.__signageUpdateJobs) {
    globalJobs.__signageUpdateJobs = new Map();
  }
  return globalJobs.__signageUpdateJobs;
}

export function updatesRoot() {
  return process.env.UPDATES_ROOT || path.join(process.cwd(), "updates");
}

export function hostSignageRoot() {
  return process.env.HOST_SIGNAGE_ROOT || "/host/signage";
}

export function getJob(id: string) {
  return jobs().get(id) || null;
}

export function listJobs() {
  return Array.from(jobs().values()).sort((a, b) =>
    a.startedAt < b.startedAt ? 1 : -1
  );
}

function persist(job: UpdateJob) {
  jobs().set(job.id, job);
  const dir = updatesRoot();
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${job.id}.json`), JSON.stringify(job, null, 2));
  fs.writeFileSync(path.join(dir, "latest.json"), JSON.stringify(job, null, 2));
}

function setProgress(
  job: UpdateJob,
  patch: Partial<UpdateJob> & { appendLog?: string }
) {
  if (patch.appendLog) {
    job.log.push(patch.appendLog);
    if (job.log.length > 200) job.log = job.log.slice(-200);
  }
  Object.assign(job, patch);
  delete (job as { appendLog?: string }).appendLog;
  persist(job);
}

function run(cmd: string, args: string[], cwd?: string) {
  return new Promise<{ code: number; output: string }>((resolve) => {
    const child = spawn(cmd, args, {
      cwd,
      env: process.env,
      shell: false,
    });
    let output = "";
    child.stdout.on("data", (d) => {
      output += d.toString();
    });
    child.stderr.on("data", (d) => {
      output += d.toString();
    });
    child.on("close", (code) => resolve({ code: code ?? 1, output }));
  });
}

async function rebuildStack(job: UpdateJob) {
  const root = hostSignageRoot();
  setProgress(job, {
    phase: "building",
    percent: 70,
    message: "Rebuilding containers…",
    appendLog: "docker compose up -d --build",
  });

  // Prefer docker compose plugin; fall back to docker-compose
  let result = await run("docker", ["compose", "up", "-d", "--build"], root);
  if (result.code !== 0) {
    result = await run("docker-compose", ["up", "-d", "--build"], root);
  }
  setProgress(job, { appendLog: result.output.slice(-4000) });
  if (result.code !== 0) {
    throw new Error("Docker rebuild failed");
  }
}

export function startGithubUpdate(opts: {
  repoUrl?: string;
  branch?: string;
  token?: string;
}) {
  const id = randomUUID();
  const job: UpdateJob = {
    id,
    source: "github",
    status: "queued",
    phase: "queued",
    percent: 0,
    message: "Queued GitHub update",
    log: [],
    startedAt: new Date().toISOString(),
  };
  persist(job);

  setImmediate(() => {
    void (async () => {
      try {
        setProgress(job, {
          status: "running",
          phase: "fetching",
          percent: 10,
          message: "Fetching from GitHub…",
        });

        const root = hostSignageRoot();
        const saved = await getSiteGithubRuntime();
        const repo = opts.repoUrl || saved.repoUrl;
        const branch = opts.branch || saved.branch;
        const work = path.join(updatesRoot(), `github-${id}`);
        fs.rmSync(work, { recursive: true, force: true });
        fs.mkdirSync(work, { recursive: true });

        const token =
          (opts.token && opts.token.trim()) ||
          saved.token ||
          process.env.GITHUB_TOKEN ||
          process.env.GH_TOKEN ||
          "";
        let cloneUrl = repo;
        if (token && cloneUrl.startsWith("https://")) {
          cloneUrl = cloneUrl.replace(
            "https://",
            `https://${encodeURIComponent(token)}@`
          );
        }

        setProgress(job, {
          percent: 25,
          message: `Cloning ${branch}…`,
          appendLog: `git clone --depth 1 --branch ${branch}`,
        });
        let result = await run("git", [
          "clone",
          "--depth",
          "1",
          "--branch",
          branch,
          cloneUrl,
          work,
        ]);
        setProgress(job, { appendLog: result.output.slice(-2000) });
        if (result.code !== 0) {
          throw new Error("git clone failed");
        }

        setProgress(job, {
          phase: "syncing",
          percent: 50,
          message: "Syncing files to /opt/signage…",
        });
        fs.mkdirSync(root, { recursive: true });
        result = await run("rsync", [
          "-a",
          "--delete",
          "--exclude",
          ".env",
          "--exclude",
          "node_modules",
          "--exclude",
          ".next",
          "--exclude",
          ".git",
          `${work}/`,
          `${root}/`,
        ]);
        setProgress(job, { appendLog: result.output.slice(-2000) });
        if (result.code !== 0) {
          throw new Error("rsync failed");
        }

        await rebuildStack(job);
        setProgress(job, {
          status: "done",
          phase: "done",
          percent: 100,
          message: "Update complete",
          finishedAt: new Date().toISOString(),
        });
      } catch (e) {
        setProgress(job, {
          status: "error",
          phase: "error",
          percent: Math.max(job.percent, 5),
          message: e instanceof Error ? e.message : "Update failed",
          finishedAt: new Date().toISOString(),
          appendLog: e instanceof Error ? e.stack || e.message : String(e),
        });
      }
    })();
  });

  return job;
}

export function startZipUpdate(zipPath: string) {
  const id = randomUUID();
  const job: UpdateJob = {
    id,
    source: "zip",
    status: "queued",
    phase: "queued",
    percent: 5,
    message: "Zip uploaded — queued for extract",
    log: [],
    startedAt: new Date().toISOString(),
  };
  persist(job);

  setImmediate(() => {
    void (async () => {
      try {
        const root = hostSignageRoot();
        const work = path.join(updatesRoot(), `zip-${id}`);
        fs.rmSync(work, { recursive: true, force: true });
        fs.mkdirSync(work, { recursive: true });

        setProgress(job, {
          status: "running",
          phase: "extracting",
          percent: 20,
          message: "Extracting zip…",
        });
        let result = await run("unzip", ["-q", zipPath, "-d", work]);
        setProgress(job, { appendLog: result.output.slice(-2000) });
        if (result.code !== 0) {
          throw new Error("unzip failed");
        }

        // If zip has a single top-level folder, use that
        const entries = fs.readdirSync(work).filter((n) => !n.startsWith("."));
        let source = work;
        if (entries.length === 1 && fs.statSync(path.join(work, entries[0])).isDirectory()) {
          source = path.join(work, entries[0]);
        }

        setProgress(job, {
          phase: "syncing",
          percent: 45,
          message: "Syncing extracted files…",
        });
        fs.mkdirSync(root, { recursive: true });
        result = await run("rsync", [
          "-a",
          "--delete",
          "--exclude",
          ".env",
          "--exclude",
          "node_modules",
          "--exclude",
          ".next",
          "--exclude",
          ".git",
          `${source}/`,
          `${root}/`,
        ]);
        setProgress(job, { appendLog: result.output.slice(-2000) });
        if (result.code !== 0) {
          throw new Error("rsync failed");
        }

        await rebuildStack(job);
        setProgress(job, {
          status: "done",
          phase: "done",
          percent: 100,
          message: "Zip update complete",
          finishedAt: new Date().toISOString(),
        });
      } catch (e) {
        setProgress(job, {
          status: "error",
          phase: "error",
          percent: Math.max(job.percent, 5),
          message: e instanceof Error ? e.message : "Update failed",
          finishedAt: new Date().toISOString(),
          appendLog: e instanceof Error ? e.stack || e.message : String(e),
        });
      } finally {
        try {
          fs.unlinkSync(zipPath);
        } catch {
          // ignore
        }
      }
    })();
  });

  return job;
}
