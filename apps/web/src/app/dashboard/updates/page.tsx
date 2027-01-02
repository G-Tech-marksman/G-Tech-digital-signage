"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";

type UpdateJob = {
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

type ApkCheck = {
  updateAvailable: boolean;
  github: {
    tag: string;
    versionName: string;
    versionCode: number;
    notes: string;
    apkName: string;
    sizeBytes: number;
    releaseUrl: string | null;
  };
  local: {
    versionName: string;
    versionCode: number;
    sizeBytes: number;
    downloadUrl: string;
  } | null;
};

type GithubPathSettings = {
  repoUrl: string;
  repo: string;
  branch: string;
  tokenConfigured: boolean;
  tokenMasked: string;
  tokenSaved: boolean;
};

function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export default function UpdatesPage() {
  const [branch, setBranch] = useState("feature/apk-downloads");
  const [repoUrl, setRepoUrl] = useState(
    "https://github.com/G-Tech-marksman/G-Tech-digital-signage.git"
  );
  const [siteToken, setSiteToken] = useState("");
  const [siteTokenMeta, setSiteTokenMeta] = useState({
    configured: false,
    masked: "",
    saved: false,
  });
  const [apkRepo, setApkRepo] = useState("G-Tech-marksman/G-Tech-digital-signage");
  const [apkBranch, setApkBranch] = useState("feature/apk-downloads");
  const [apkToken, setApkToken] = useState("");
  const [apkTokenMeta, setApkTokenMeta] = useState({
    configured: false,
    masked: "",
    saved: false,
  });
  const [settingsBusy, setSettingsBusy] = useState<"site" | "apk" | null>(null);
  const [settingsMessage, setSettingsMessage] = useState("");
  const [job, setJob] = useState<UpdateJob | null>(null);
  const [uploadPercent, setUploadPercent] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [apkCheck, setApkCheck] = useState<ApkCheck | null>(null);
  const [apkBusy, setApkBusy] = useState<"check" | "deploy" | null>(null);
  const [apkMessage, setApkMessage] = useState("");
  const [apkError, setApkError] = useState("");
  const [localLatest, setLocalLatest] = useState<{
    versionName: string;
    versionCode: number;
    sizeBytes: number;
    downloadUrl: string;
  } | null>(null);
  const pollRef = useRef<number | null>(null);

  const stopPoll = () => {
    if (pollRef.current) {
      window.clearInterval(pollRef.current);
      pollRef.current = null;
    }
  };

  const applySettings = useCallback((site: GithubPathSettings, apk: GithubPathSettings) => {
    setRepoUrl(site.repoUrl);
    setBranch(site.branch);
    setSiteTokenMeta({
      configured: site.tokenConfigured,
      masked: site.tokenMasked,
      saved: site.tokenSaved,
    });
    setApkRepo(apk.repo);
    setApkBranch(apk.branch);
    setApkTokenMeta({
      configured: apk.tokenConfigured,
      masked: apk.tokenMasked,
      saved: apk.tokenSaved,
    });
  }, []);

  const loadGithubSettings = useCallback(async () => {
    const res = await fetch("/api/system/github-settings");
    if (!res.ok) return;
    const data = await res.json();
    if (data.site && data.apk) applySettings(data.site, data.apk);
  }, [applySettings]);

  const pollJob = useCallback((id: string) => {
    stopPoll();
    pollRef.current = window.setInterval(async () => {
      const res = await fetch(`/api/system/update/status?id=${encodeURIComponent(id)}`);
      if (!res.ok) return;
      const data: UpdateJob = await res.json();
      setJob(data);
      if (data.status === "done" || data.status === "error") {
        stopPoll();
      }
    }, 1500);
  }, []);

  const loadLocalApk = useCallback(async () => {
    const res = await fetch("/api/apk/latest");
    if (!res.ok) {
      setLocalLatest(null);
      return;
    }
    const data = await res.json();
    setLocalLatest({
      versionName: data.versionName,
      versionCode: data.versionCode,
      sizeBytes: data.sizeBytes,
      downloadUrl: data.downloadUrl,
    });
  }, []);

  useEffect(() => {
    (async () => {
      const res = await fetch("/api/system/update/status");
      if (!res.ok) return;
      const data = await res.json();
      if (data.latest) {
        setJob(data.latest);
        if (data.latest.status === "queued" || data.latest.status === "running") {
          pollJob(data.latest.id);
        }
      }
    })();
    loadLocalApk();
    loadGithubSettings();
    return () => stopPoll();
  }, [pollJob, loadLocalApk, loadGithubSettings]);

  async function saveSiteSettings() {
    setSettingsBusy("site");
    setSettingsMessage("");
    setError("");
    try {
      const body: {
        site: { repoUrl: string; branch: string; token?: string | null };
      } = {
        site: { repoUrl, branch },
      };
      if (siteToken.trim()) body.site.token = siteToken.trim();
      const res = await fetch("/api/system/github-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save site settings");
      applySettings(data.site, data.apk);
      setSiteToken("");
      setSettingsMessage("Site GitHub settings saved");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save site settings");
    } finally {
      setSettingsBusy(null);
    }
  }

  async function clearSiteToken() {
    setSettingsBusy("site");
    setSettingsMessage("");
    setError("");
    try {
      const res = await fetch("/api/system/github-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ site: { token: "" } }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to clear token");
      applySettings(data.site, data.apk);
      setSiteToken("");
      setSettingsMessage("Site token cleared (env fallback still applies if set)");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to clear token");
    } finally {
      setSettingsBusy(null);
    }
  }

  async function saveApkSettings() {
    setSettingsBusy("apk");
    setSettingsMessage("");
    setApkError("");
    try {
      const body: {
        apk: { repo: string; branch: string; token?: string | null };
      } = {
        apk: { repo: apkRepo, branch: apkBranch },
      };
      if (apkToken.trim()) body.apk.token = apkToken.trim();
      const res = await fetch("/api/system/github-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save APK settings");
      applySettings(data.site, data.apk);
      setApkToken("");
      setSettingsMessage("APK GitHub settings saved");
    } catch (err) {
      setApkError(err instanceof Error ? err.message : "Failed to save APK settings");
    } finally {
      setSettingsBusy(null);
    }
  }

  async function clearApkToken() {
    setSettingsBusy("apk");
    setSettingsMessage("");
    setApkError("");
    try {
      const res = await fetch("/api/system/github-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apk: { token: "" } }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to clear token");
      applySettings(data.site, data.apk);
      setApkToken("");
      setSettingsMessage("APK token cleared (env fallback still applies if set)");
    } catch (err) {
      setApkError(err instanceof Error ? err.message : "Failed to clear token");
    } finally {
      setSettingsBusy(null);
    }
  }

  async function checkApkUpdate() {
    setApkBusy("check");
    setApkError("");
    setApkMessage("");
    try {
      const res = await fetch("/api/apk/check-github");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "APK check failed");
      setApkCheck(data);
      setApkMessage(
        data.updateAvailable
          ? `GitHub has v${data.github.versionName} (code ${data.github.versionCode}) ready to deploy`
          : `Already current with GitHub v${data.github.versionName}`
      );
      if (data.local) setLocalLatest(data.local);
    } catch (err) {
      setApkError(err instanceof Error ? err.message : "APK check failed");
    } finally {
      setApkBusy(null);
    }
  }

  async function downloadAndDeployApk() {
    setApkBusy("deploy");
    setApkError("");
    setApkMessage("");
    try {
      const payload: { repo?: string; branch?: string; token?: string } = {
        repo: apkRepo,
        branch: apkBranch,
      };
      if (apkToken.trim()) payload.token = apkToken.trim();
      const res = await fetch("/api/apk/sync-github", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "APK deploy failed");
      setApkMessage(data.message || "APK downloaded and deployed");
      if (data.release) {
        setLocalLatest({
          versionName: data.release.versionName,
          versionCode: data.release.versionCode,
          sizeBytes: data.release.sizeBytes,
          downloadUrl: data.release.downloadUrl,
        });
      }
      await loadLocalApk();
      await loadGithubSettings();
      setApkToken("");
      const checkRes = await fetch("/api/apk/check-github");
      if (checkRes.ok) setApkCheck(await checkRes.json());
    } catch (err) {
      setApkError(err instanceof Error ? err.message : "APK deploy failed");
    } finally {
      setApkBusy(null);
    }
  }

  async function updateFromGithub(e: FormEvent) {
    e.preventDefault();
    setError("");
    setUploadPercent(0);
    const payload: { repoUrl: string; branch: string; token?: string } = { repoUrl, branch };
    if (siteToken.trim()) payload.token = siteToken.trim();
    const res = await fetch("/api/system/update/github", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "GitHub update failed to start");
      return;
    }
    setSiteToken("");
    await loadGithubSettings();
    setJob(data);
    pollJob(data.id);
  }

  function uploadZip(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const form = e.currentTarget;
    const fileInput = form.elements.namedItem("file") as HTMLInputElement;
    const file = fileInput.files?.[0];
    if (!file) return;

    const fd = new FormData();
    fd.append("file", file);

    setUploading(true);
    setUploadPercent(0);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/system/update/zip");
    xhr.upload.onprogress = (ev) => {
      if (!ev.lengthComputable) return;
      setUploadPercent(Math.round((ev.loaded / ev.total) * 100));
    };
    xhr.onload = () => {
      setUploading(false);
      try {
        const data = JSON.parse(xhr.responseText);
        if (xhr.status >= 400) {
          setError(data.error || "Zip upload failed");
          return;
        }
        setJob(data);
        setUploadPercent(100);
        pollJob(data.id);
        form.reset();
      } catch {
        setError("Invalid server response");
      }
    };
    xhr.onerror = () => {
      setUploading(false);
      setError("Network error while uploading zip");
    };
    xhr.send(fd);
  }

  const overallPercent =
    uploading && (!job || job.status === "queued")
      ? Math.min(uploadPercent, 99)
      : job?.percent || (uploading ? uploadPercent : 0);

  return (
    <div className="fade-up" style={{ display: "grid", gap: "1.25rem" }}>
      <div>
        <h1
          style={{
            margin: 0,
            fontFamily: "var(--font-display)",
            fontSize: "2rem",
            letterSpacing: "-0.03em",
          }}
        >
          System updates
        </h1>
        <p style={{ color: "var(--muted)", margin: "0.4rem 0 0" }}>
          Pull the latest code from GitHub or upload a project zip. Also check, download, and deploy
          the latest player APK for devices.
        </p>
      </div>

      <div className="panel" style={{ padding: "1.15rem", display: "grid", gap: "0.85rem" }}>
        <div style={{ fontWeight: 700 }}>Player APK</div>
        <div style={{ color: "var(--muted)", fontSize: "0.9rem" }}>
          {localLatest
            ? `On this server: v${localLatest.versionName} (code ${localLatest.versionCode}) · ${formatBytes(localLatest.sizeBytes)}`
            : "No APK published on this server yet"}
        </div>
        {apkCheck ? (
          <div style={{ color: "var(--muted)", fontSize: "0.9rem" }}>
            GitHub latest: v{apkCheck.github.versionName} (code {apkCheck.github.versionCode}) ·{" "}
            {apkCheck.github.apkName} · {formatBytes(apkCheck.github.sizeBytes)}
            {apkCheck.updateAvailable ? " · newer than server" : " · already deployed"}
          </div>
        ) : null}
        <label style={{ display: "grid", gap: 4 }}>
          <span style={{ fontSize: "0.85rem", color: "var(--muted)" }}>
            APK GitHub repo (owner/repo or URL)
          </span>
          <input
            className="input"
            value={apkRepo}
            onChange={(e) => setApkRepo(e.target.value)}
            placeholder="owner/repo"
          />
        </label>
        <label style={{ display: "grid", gap: 4 }}>
          <span style={{ fontSize: "0.85rem", color: "var(--muted)" }}>APK branch</span>
          <input
            className="input"
            value={apkBranch}
            onChange={(e) => setApkBranch(e.target.value)}
            placeholder="Branch"
          />
        </label>
        <label style={{ display: "grid", gap: 4 }}>
          <span style={{ fontSize: "0.85rem", color: "var(--muted)" }}>
            APK GitHub token
            {apkTokenMeta.configured
              ? ` · saved as ${apkTokenMeta.masked}${apkTokenMeta.saved ? "" : " (from env)"}`
              : " · not configured"}
          </span>
          <input
            className="input"
            type="password"
            autoComplete="off"
            value={apkToken}
            onChange={(e) => setApkToken(e.target.value)}
            placeholder={
              apkTokenMeta.configured
                ? "Leave blank to keep saved token"
                : "ghp_… or github_pat_…"
            }
          />
        </label>
        <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
          <button
            className="btn btn-ghost"
            type="button"
            onClick={saveApkSettings}
            disabled={settingsBusy !== null || apkBusy !== null}
          >
            {settingsBusy === "apk" ? "Saving…" : "Save APK GitHub settings"}
          </button>
          {apkTokenMeta.saved ? (
            <button
              className="btn btn-ghost"
              type="button"
              onClick={clearApkToken}
              disabled={settingsBusy !== null || apkBusy !== null}
            >
              Clear saved APK token
            </button>
          ) : null}
          <button
            className="btn btn-ghost"
            type="button"
            onClick={checkApkUpdate}
            disabled={apkBusy !== null}
          >
            {apkBusy === "check" ? "Checking…" : "Check for APK update"}
          </button>
          <button
            className="btn btn-primary"
            type="button"
            onClick={downloadAndDeployApk}
            disabled={apkBusy !== null}
          >
            {apkBusy === "deploy" ? "Downloading & deploying…" : "Download & deploy APK"}
          </button>
          {localLatest ? (
            <a className="btn btn-ghost" href={localLatest.downloadUrl}>
              Download from server
            </a>
          ) : null}
          <a className="btn btn-ghost" href="/dashboard/downloads">
            Open Downloads
          </a>
        </div>
        {apkMessage ? (
          <div style={{ color: "var(--accent)", fontSize: "0.9rem" }}>{apkMessage}</div>
        ) : null}
        {apkError ? <div style={{ color: "#ffb4b4", fontSize: "0.9rem" }}>{apkError}</div> : null}
      </div>

      <div className="panel" style={{ padding: "1.15rem", display: "grid", gap: "0.75rem" }}>
        <div style={{ fontWeight: 700 }}>Progress</div>
        <div
          style={{
            height: 14,
            borderRadius: 999,
            background: "rgba(0,0,0,0.35)",
            overflow: "hidden",
            border: "1px solid var(--line)",
          }}
        >
          <div
            style={{
              height: "100%",
              width: `${overallPercent}%`,
              background: "linear-gradient(90deg, #c48910, #e0b12a, #3ecf8e)",
              transition: "width 0.25s ease",
            }}
          />
        </div>
        <div style={{ color: "var(--muted)", fontSize: "0.9rem" }}>
          {uploading
            ? `Uploading zip… ${uploadPercent}%`
            : job
              ? `${job.message} (${job.percent}%)`
              : "Idle — choose GitHub or zip update"}
        </div>
        {job ? (
          <div style={{ fontSize: "0.85rem", color: "var(--muted)" }}>
            Source: {job.source} · status: {job.status} · phase: {job.phase}
          </div>
        ) : null}
      </div>

      {settingsMessage ? (
        <div className="panel" style={{ padding: "0.9rem 1.1rem", color: "var(--accent)" }}>
          {settingsMessage}
        </div>
      ) : null}

      {error ? (
        <div className="panel" style={{ padding: "0.9rem 1.1rem", color: "#ffb4b4" }}>
          {error}
        </div>
      ) : null}

      <form className="panel" onSubmit={updateFromGithub} style={{ padding: "1.1rem", display: "grid", gap: "0.75rem" }}>
        <div style={{ fontWeight: 700 }}>Update from GitHub</div>
        <label style={{ display: "grid", gap: 4 }}>
          <span style={{ fontSize: "0.85rem", color: "var(--muted)" }}>Repo URL or owner/repo</span>
          <input
            className="input"
            value={repoUrl}
            onChange={(e) => setRepoUrl(e.target.value)}
            placeholder="Repo URL"
          />
        </label>
        <label style={{ display: "grid", gap: 4 }}>
          <span style={{ fontSize: "0.85rem", color: "var(--muted)" }}>Branch</span>
          <input
            className="input"
            value={branch}
            onChange={(e) => setBranch(e.target.value)}
            placeholder="Branch"
          />
        </label>
        <label style={{ display: "grid", gap: 4 }}>
          <span style={{ fontSize: "0.85rem", color: "var(--muted)" }}>
            GitHub token
            {siteTokenMeta.configured
              ? ` · saved as ${siteTokenMeta.masked}${siteTokenMeta.saved ? "" : " (from env)"}`
              : " · not configured"}
          </span>
          <input
            className="input"
            type="password"
            autoComplete="off"
            value={siteToken}
            onChange={(e) => setSiteToken(e.target.value)}
            placeholder={
              siteTokenMeta.configured
                ? "Leave blank to keep saved token"
                : "ghp_… or github_pat_…"
            }
          />
        </label>
        <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
          <button
            className="btn btn-ghost"
            type="button"
            onClick={saveSiteSettings}
            disabled={settingsBusy !== null || uploading || job?.status === "running"}
          >
            {settingsBusy === "site" ? "Saving…" : "Save GitHub settings"}
          </button>
          {siteTokenMeta.saved ? (
            <button
              className="btn btn-ghost"
              type="button"
              onClick={clearSiteToken}
              disabled={settingsBusy !== null || uploading || job?.status === "running"}
            >
              Clear saved token
            </button>
          ) : null}
          <button
            className="btn btn-primary"
            type="submit"
            style={{ justifySelf: "start" }}
            disabled={uploading || job?.status === "running"}
          >
            Pull & deploy from GitHub
          </button>
        </div>
      </form>

      <form className="panel" onSubmit={uploadZip} style={{ padding: "1.1rem", display: "grid", gap: "0.75rem" }}>
        <div style={{ fontWeight: 700 }}>Update from ZIP</div>
        <input className="input" type="file" name="file" accept=".zip,application/zip" required />
        <button className="btn btn-primary" type="submit" style={{ justifySelf: "start" }} disabled={uploading || job?.status === "running"}>
          {uploading ? `Uploading ${uploadPercent}%…` : "Upload zip & deploy"}
        </button>
      </form>

      {job?.log?.length ? (
        <div className="panel" style={{ padding: "1rem", display: "grid", gap: "0.5rem" }}>
          <div style={{ fontWeight: 700 }}>Log</div>
          <pre
            style={{
              margin: 0,
              maxHeight: 280,
              overflow: "auto",
              whiteSpace: "pre-wrap",
              color: "var(--muted)",
              fontSize: "0.8rem",
            }}
          >
            {job.log.join("\n")}
          </pre>
        </div>
      ) : null}
    </div>
  );
}
