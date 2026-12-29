"use client";

import { useCallback, useEffect, useState } from "react";
import type { MediaAsset, Playlist } from "@/lib/types";

export default function PlaylistsPage() {
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [media, setMedia] = useState<MediaAsset[]>([]);
  const [name, setName] = useState("Main Loop");
  const [selected, setSelected] = useState<string[]>([]);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    const [pRes, mRes] = await Promise.all([fetch("/api/playlists"), fetch("/api/media")]);
    if (pRes.ok) setPlaylists(await pRes.json());
    if (mRes.ok) setMedia(await mRes.json());
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function toggleMedia(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function createPlaylist() {
    setMessage("");
    const res = await fetch("/api/playlists", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        items: selected.map((mediaId) => {
          const asset = media.find((m) => m.id === mediaId);
          return {
            mediaId,
            durationMs: asset?.type === "image" ? asset.durationMs || 10000 : 10000,
          };
        }),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMessage(data.error || "Failed");
      return;
    }
    setSelected([]);
    setMessage("Playlist created");
    await load();
  }

  async function pushPlaylist(id: string) {
    const res = await fetch(`/api/playlists/${id}`);
    if (!res.ok) return;
    const playlist: Playlist = await res.json();
    const put = await fetch(`/api/playlists/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: playlist.name,
        items: playlist.items.map((i) => ({ mediaId: i.mediaId, durationMs: i.durationMs })),
        push: true,
      }),
    });
    if (put.ok) setMessage("Pushed to assigned screens");
  }

  async function remove(id: string) {
    if (!confirm("Delete playlist?")) return;
    await fetch(`/api/playlists/${id}`, { method: "DELETE" });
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
          Playlists
        </h1>
        <p style={{ color: "var(--muted)", margin: "0.4rem 0 0" }}>
          Order media into a loop, then assign it from Screens.
        </p>
      </div>

      <div className="panel" style={{ padding: "1.1rem", display: "grid", gap: "0.9rem" }}>
        <input
          className="input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Playlist name"
        />
        <div style={{ display: "grid", gap: "0.5rem" }}>
          <div style={{ color: "var(--muted)", fontSize: "0.85rem" }}>
            Select media in playback order
          </div>
          {media.length === 0 ? (
            <div style={{ color: "var(--muted)" }}>Upload media first.</div>
          ) : (
            media.map((asset) => {
              const on = selected.includes(asset.id);
              const order = selected.indexOf(asset.id);
              return (
                <button
                  key={asset.id}
                  type="button"
                  onClick={() => toggleMedia(asset.id)}
                  className="btn btn-ghost"
                  style={{
                    justifyContent: "space-between",
                    borderRadius: 12,
                    borderColor: on ? "rgba(212,160,23,0.55)" : undefined,
                    background: on ? "rgba(212,160,23,0.08)" : undefined,
                  }}
                >
                  <span>
                    {asset.filename}{" "}
                    <span style={{ color: "var(--muted)" }}>({asset.type})</span>
                  </span>
                  <span style={{ color: "var(--accent)", fontWeight: 700 }}>
                    {on ? `#${order + 1}` : "Add"}
                  </span>
                </button>
              );
            })
          )}
        </div>
        <button
          className="btn btn-primary"
          type="button"
          onClick={createPlaylist}
          disabled={!name.trim() || selected.length === 0}
          style={{ justifySelf: "start" }}
        >
          Create playlist
        </button>
      </div>

      {message ? (
        <div className="panel" style={{ padding: "0.9rem 1.1rem", color: "var(--accent)" }}>
          {message}
        </div>
      ) : null}

      <div style={{ display: "grid", gap: "0.75rem" }}>
        {playlists.map((playlist) => (
          <div key={playlist.id} className="panel" style={{ padding: "1.1rem", display: "grid", gap: "0.7rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: "1rem", flexWrap: "wrap" }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: "1.05rem" }}>{playlist.name}</div>
                <div style={{ color: "var(--muted)", fontSize: "0.85rem" }}>
                  {playlist.items.length} items
                  {playlist._count ? ` · ${playlist._count.screens} screens` : ""}
                </div>
              </div>
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <button className="btn btn-primary" type="button" onClick={() => pushPlaylist(playlist.id)}>
                  Push to screens
                </button>
                <button className="btn btn-danger" type="button" onClick={() => remove(playlist.id)}>
                  Delete
                </button>
              </div>
            </div>
            <ol style={{ margin: 0, paddingLeft: "1.2rem", color: "var(--muted)" }}>
              {playlist.items.map((item) => (
                <li key={item.id}>
                  {item.media.filename} ({item.media.type}
                  {item.media.type === "image" ? ` · ${Math.round(item.durationMs / 1000)}s` : ""})
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
    </div>
  );
}
