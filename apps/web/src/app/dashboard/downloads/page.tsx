"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";

type ApkRelease = {
  id: string;
  versionName: string;
  versionCode: number;
  filename: string;
  sizeBytes: number;
  notes: string;
  isLatest: boolean;
  createdAt: string;
  downloadUrl: string;
};

function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export default function DownloadsPage() {
  const [releases, setReleases] = useState<ApkRelease[]>([]);
  const [versionName, setVersionName] = useState("1.0.0");
  const [versionCode, setVersionCode] = useState("1");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [publicOrigin, setPublicOrigin] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/apk");
    if (res.ok) setReleases(await res.json());
  }, []);

  useEffect(() => {
    load();
    setPublicOrigin(window.location.origin);
  }, [load]);

  async function syncFromGithub() {
    setSyncing(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch("/api/apk/sync-github", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "GitHub sync failed");
      setMessage(data.message || "Synced from GitHub");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "GitHub sync failed");
    } finally {
      setSyncing(false);
    }
  }

  async function onUpload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    fd.set("versionName", versionName);
    fd.set("versionCode", versionCode);
    fd.set("notes", notes);
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch("/api/apk", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      form.reset();
      setMessage(`Published ${data.versionName} (code ${data.versionCode}) as latest`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  async function setLatest(id: string) {
    const res = await fetch(`/api/apk/${id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "setLatest" }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Failed");
      return;
    }
    setMessage("Latest APK updated — players can download the new version");
    await load();
  }

  async function remove(id: string) {
    if (!confirm("Delete this APK release?")) return;
    const res = await fetch(`/api/apk/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Delete failed");
      return;
    }
    await load();
  }

  const latest = releases.find((r) => r.isLatest) || releases[0];
  const publicPage = `${publicOrigin}/download`;
  const qrTarget = latest?.downloadUrl || publicPage;
  const qrUrl = publicOrigin
    ? `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(qrTarget)}`
    : "";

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
          Downloads
        </h1>
        <p style={{ color: "var(--muted)", margin: "0.4rem 0 0" }}>
          Publish the Altera Corp Digital Signage player APK, sync new builds from GitHub, and share a QR
          download link.
        </p>
      </div>

      <div className="panel" style={{ padding: "1.2rem", display: "grid", gap: "0.85rem" }}>
        <div style={{ fontWeight: 700 }}>GitHub APK update</div>
        <p style={{ margin: 0, color: "var(--muted)", fontSize: "0.9rem" }}>
          Check the latest GitHub Release, then download and deploy it to this server for players.
        </p>
        <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
          <button
            className="btn btn-ghost"
            type="button"
            onClick={async () => {
              setSyncing(true);
              setError("");
              setMessage("");
              try {
                const res = await fetch("/api/apk/check-github");
                const data = await res.json();
                if (!res.ok) throw new Error(data.error || "Check failed");
                setMessage(
                  data.updateAvailable
                    ? `GitHub has v${data.github.versionName} — use Download & deploy`
                    : `Already on GitHub latest v${data.github.versionName}`
                );
              } catch (err) {
                setError(err instanceof Error ? err.message : "Check failed");
              } finally {
                setSyncing(false);
              }
            }}
            disabled={syncing}
          >
            {syncing ? "Working…" : "Check for update"}
          </button>
          <button
            className="btn btn-primary"
            type="button"
            onClick={syncFromGithub}
            disabled={syncing}
          >
            {syncing ? "Deploying…" : "Download & deploy"}
          </button>
        </div>
      </div>

      {latest ? (
        <div
          className="panel"
          style={{
            padding: "1.2rem",
            display: "grid",
            gap: "1rem",
            gridTemplateColumns: "minmax(0,1fr) auto",
            alignItems: "center",
          }}
        >
          <div style={{ display: "grid", gap: "0.65rem" }}>
            <div style={{ fontWeight: 700 }}>Latest player (available on site)</div>
            <div style={{ color: "var(--muted)" }}>
              v{latest.versionName} (code {latest.versionCode}) · {formatBytes(latest.sizeBytes)}
            </div>
            {latest.notes ? <div>{latest.notes}</div> : null}
            <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
              <a className="btn btn-primary" href={latest.downloadUrl}>
                Download APK
              </a>
              <a className="btn btn-ghost" href="/download" target="_blank" rel="noreferrer">
                Open public page
              </a>
            </div>
            <div style={{ color: "var(--muted)", fontSize: "0.85rem" }}>
              Public page: {publicPage}
            </div>
          </div>
          {qrUrl ? (
            <div style={{ textAlign: "center" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qrUrl}
                alt="QR download"
                width={160}
                height={160}
                style={{
                  borderRadius: 12,
                  background: "#fff",
                  padding: 8,
                  border: "1px solid var(--line)",
                }}
              />
              <div style={{ color: "var(--muted)", fontSize: "0.8rem", marginTop: 6 }}>
                Scan to download
              </div>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="panel" style={{ padding: "1.2rem", color: "var(--muted)" }}>
          No APK on this server yet. Use <strong>Check update from GitHub</strong> after the Android
          build workflow publishes a release, or upload an APK manually below.
        </div>
      )}

      <form className="panel" onSubmit={onUpload} style={{ padding: "1.1rem", display: "grid", gap: "0.75rem" }}>
        <div style={{ fontWeight: 700 }}>Upload APK manually</div>
        <input className="input" type="file" name="file" accept=".apk,application/vnd.android.package-archive" required />
        <div style={{ display: "grid", gap: "0.75rem", gridTemplateColumns: "repeat(auto-fit,minmax(160px,1fr))" }}>
          <input
            className="input"
            value={versionName}
            onChange={(e) => setVersionName(e.target.value)}
            placeholder="Version name (1.0.1)"
            required
          />
          <input
            className="input"
            type="number"
            min={1}
            value={versionCode}
            onChange={(e) => setVersionCode(e.target.value)}
            placeholder="Version code"
            required
          />
        </div>
        <textarea
          className="input"
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Release notes (optional)"
        />
        <button className="btn btn-primary" type="submit" disabled={busy} style={{ justifySelf: "start" }}>
          {busy ? "Uploading…" : "Publish update"}
        </button>
      </form>

      {message ? (
        <div className="panel" style={{ padding: "0.9rem 1.1rem", color: "var(--accent)" }}>
          {message}
        </div>
      ) : null}
      {error ? (
        <div className="panel" style={{ padding: "0.9rem 1.1rem", color: "#ffb4b4" }}>
          {error}
        </div>
      ) : null}

      <div style={{ display: "grid", gap: "0.75rem" }}>
        {releases.map((release) => (
          <div
            key={release.id}
            className="panel"
            style={{
              padding: "1rem 1.1rem",
              display: "flex",
              justifyContent: "space-between",
              gap: "1rem",
              flexWrap: "wrap",
              alignItems: "center",
            }}
          >
            <div>
              <div style={{ fontWeight: 700 }}>
                v{release.versionName}{" "}
                <span style={{ color: "var(--muted)", fontWeight: 500 }}>
                  · code {release.versionCode}
                  {release.isLatest ? " · latest" : ""}
                </span>
              </div>
              <div style={{ color: "var(--muted)", fontSize: "0.85rem" }}>
                {release.filename} · {formatBytes(release.sizeBytes)} ·{" "}
                {new Date(release.createdAt).toLocaleString()}
              </div>
            </div>
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
              <a className="btn btn-ghost" href={release.downloadUrl}>
                Download
              </a>
              {!release.isLatest ? (
                <button className="btn btn-primary" type="button" onClick={() => setLatest(release.id)}>
                  Set latest
                </button>
              ) : null}
              <button className="btn btn-danger" type="button" onClick={() => remove(release.id)}>
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
