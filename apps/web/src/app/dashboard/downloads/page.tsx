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
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/apk");
    if (res.ok) setReleases(await res.json());
  }, []);

  useEffect(() => {
    load();
  }, [load]);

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
          Publish the G-Tech Digital Signage player APK for phones and Android TV boxes. New uploads
          become the latest update.
        </p>
      </div>

      {latest ? (
        <div className="panel" style={{ padding: "1.2rem", display: "grid", gap: "0.75rem" }}>
          <div style={{ fontWeight: 700 }}>Latest player</div>
          <div style={{ color: "var(--muted)" }}>
            v{latest.versionName} (code {latest.versionCode}) · {formatBytes(latest.sizeBytes)}
          </div>
          {latest.notes ? <div>{latest.notes}</div> : null}
          <a className="btn btn-primary" href={latest.downloadUrl} style={{ justifySelf: "start" }}>
            Download APK
          </a>
          <div style={{ color: "var(--muted)", fontSize: "0.85rem" }}>
            Direct link: {latest.downloadUrl}
          </div>
        </div>
      ) : (
        <div className="panel" style={{ padding: "1.2rem", color: "var(--muted)" }}>
          No APK published yet. Build `apps/android` and upload the APK below.
        </div>
      )}

      <form className="panel" onSubmit={onUpload} style={{ padding: "1.1rem", display: "grid", gap: "0.75rem" }}>
        <div style={{ fontWeight: 700 }}>Upload new APK update</div>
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
              {release.notes ? <div style={{ marginTop: 4 }}>{release.notes}</div> : null}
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
