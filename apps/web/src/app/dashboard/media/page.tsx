"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import type { MediaAsset } from "@/lib/types";

function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export default function MediaPage() {
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/media");
    if (res.ok) setAssets(await res.json());
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function onUpload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    setUploading(true);
    setError("");
    try {
      const res = await fetch("/api/media", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      form.reset();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function remove(id: string) {
    if (!confirm("Delete this media file?")) return;
    await fetch(`/api/media/${id}`, { method: "DELETE" });
    await load();
  }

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
          Media library
        </h1>
        <p style={{ color: "var(--muted)", margin: "0.4rem 0 0" }}>
          Upload images (jpg, png, webp) and videos (mp4).
        </p>
      </div>

      <form
        className="panel"
        onSubmit={onUpload}
        style={{ padding: "1.1rem", display: "flex", gap: "0.75rem", flexWrap: "wrap" }}
      >
        <input className="input" style={{ flex: "1 1 240px" }} type="file" name="file" required accept="image/jpeg,image/png,image/webp,video/mp4" />
        <input
          className="input"
          style={{ width: 160 }}
          type="number"
          name="durationMs"
          placeholder="Image ms"
          defaultValue={10000}
          min={1000}
          step={1000}
        />
        <button className="btn btn-primary" type="submit" disabled={uploading}>
          {uploading ? "Uploading…" : "Upload"}
        </button>
      </form>

      {error ? <div style={{ color: "#ffb4b4" }}>{error}</div> : null}

      <div style={{ display: "grid", gap: "0.75rem" }}>
        {assets.length === 0 ? (
          <div className="panel" style={{ padding: "2rem", color: "var(--muted)" }}>
            No media yet. Upload a photo or MP4 to get started.
          </div>
        ) : (
          assets.map((asset) => (
            <div
              key={asset.id}
              className="panel"
              style={{
                padding: "0.95rem 1.1rem",
                display: "flex",
                justifyContent: "space-between",
                gap: "1rem",
                alignItems: "center",
                flexWrap: "wrap",
              }}
            >
              <div style={{ display: "flex", gap: "0.9rem", alignItems: "center" }}>
                {asset.type === "image" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={`/api/media/${asset.id}/file`}
                    alt=""
                    style={{
                      width: 72,
                      height: 48,
                      objectFit: "cover",
                      borderRadius: 8,
                      border: "1px solid var(--line)",
                    }}
                  />
                ) : (
                  <div
                    style={{
                      width: 72,
                      height: 48,
                      borderRadius: 8,
                      border: "1px solid var(--line)",
                      display: "grid",
                      placeItems: "center",
                      color: "var(--accent)",
                      fontWeight: 700,
                      fontSize: "0.75rem",
                    }}
                  >
                    MP4
                  </div>
                )}
                <div>
                  <div style={{ fontWeight: 650 }}>{asset.filename}</div>
                  <div style={{ color: "var(--muted)", fontSize: "0.85rem" }}>
                    {asset.type} · {formatBytes(asset.sizeBytes)}
                    {asset.durationMs ? ` · ${Math.round(asset.durationMs / 1000)}s` : ""}
                  </div>
                </div>
              </div>
              <button className="btn btn-danger" type="button" onClick={() => remove(asset.id)}>
                Delete
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
