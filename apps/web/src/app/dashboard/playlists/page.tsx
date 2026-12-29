"use client";

import { useCallback, useEffect, useState } from "react";
import type { MediaAsset, Playlist } from "@/lib/types";

export default function PlaylistsPage() {
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [media, setMedia] = useState<MediaAsset[]>([]);
  const [name, setName] = useState("Main Loop");
  const [selected, setSelected] = useState<string[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [pushOrientation, setPushOrientation] = useState<"horizontal" | "vertical">("horizontal");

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

  function startEdit(playlist: Playlist) {
    setEditingId(playlist.id);
    setName(playlist.name);
    setSelected(playlist.items.map((i) => i.mediaId));
    setMessage(`Editing “${playlist.name}” — select media, then tap Save`);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function cancelEdit() {
    setEditingId(null);
    setName("Main Loop");
    setSelected([]);
    setMessage("");
  }

  async function savePlaylist(opts: { push?: boolean } = {}) {
    setMessage("");
    setBusy(true);
    try {
      if (selected.length === 0) {
        setMessage("Select at least one media item before saving");
        return;
      }
      if (!name.trim()) {
        setMessage("Playlist name required");
        return;
      }

      const items = selected.map((mediaId) => {
        const asset = media.find((m) => m.id === mediaId);
        return {
          mediaId,
          durationMs: asset?.type === "image" ? asset.durationMs || 10000 : 10000,
        };
      });

      const res = editingId
        ? await fetch(`/api/playlists/${editingId}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: name.trim(),
              items,
              push: !!opts.push,
              orientation: pushOrientation,
            }),
          })
        : await fetch("/api/playlists", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: name.trim(), items }),
          });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");

      const savedId = editingId || data.id;
      setSelected([]);
      setEditingId(null);
      setName("Main Loop");
      setMessage(
        opts.push
          ? `Saved & pushed “${data.name}” (${data.items?.length ?? items.length} items)`
          : `Saved “${data.name}” with ${data.items?.length ?? items.length} item(s)`
      );
      await load();

      // New playlists aren't assigned yet — if push requested on create, nothing to push.
      if (opts.push && !editingId && savedId) {
        setMessage(`Saved “${data.name}”. Assign it on Screens, then push.`);
      }
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  async function pushPlaylist(id: string) {
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch(`/api/playlists/${id}`);
      if (!res.ok) throw new Error("Playlist not found");
      const playlist: Playlist = await res.json();
      if (!playlist.items.length) {
        setMessage("Playlist has no media. Tap Edit, select files, then Save.");
        return;
      }
      const put = await fetch(`/api/playlists/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: playlist.name,
          items: playlist.items.map((i) => ({ mediaId: i.mediaId, durationMs: i.durationMs })),
          push: true,
          orientation: pushOrientation,
        }),
      });
      const data = await put.json().catch(() => ({}));
      if (!put.ok) throw new Error(data.error || "Push failed");
      setMessage(
        `Pushed “${playlist.name}” (${playlist.items.length} items, ${pushOrientation}) to assigned screens`
      );
      await load();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Push failed");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!confirm("Delete playlist?")) return;
    await fetch(`/api/playlists/${id}`, { method: "DELETE" });
    if (editingId === id) cancelEdit();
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
          Select media → Save. Then Push to screens (or Save & push while editing).
        </p>
      </div>

      <div
        className="panel"
        style={{
          padding: "1.1rem",
          display: "grid",
          gap: "0.9rem",
          border: editingId ? "1px solid rgba(212,160,23,0.45)" : undefined,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", gap: "0.75rem", flexWrap: "wrap" }}>
          <div style={{ fontWeight: 700 }}>
            {editingId ? "Editing playlist — remember to Save" : "New playlist"}
          </div>
          {editingId ? (
            <button className="btn btn-ghost" type="button" onClick={cancelEdit}>
              Cancel
            </button>
          ) : null}
        </div>
        <input
          className="input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Playlist name"
        />
        <div style={{ display: "grid", gap: "0.5rem" }}>
          <div style={{ color: "var(--muted)", fontSize: "0.85rem" }}>
            Tap media to add/remove · {selected.length} selected
          </div>
          {media.length === 0 ? (
            <div style={{ color: "var(--muted)" }}>Upload media first (Media page).</div>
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
        <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap", alignItems: "center" }}>
          <select
            className="input"
            style={{ width: "auto", minWidth: 160 }}
            value={pushOrientation}
            onChange={(e) => setPushOrientation(e.target.value as "horizontal" | "vertical")}
          >
            <option value="horizontal">Horizontal</option>
            <option value="vertical">Vertical</option>
          </select>
          <button
            className="btn btn-primary"
            type="button"
            onClick={() => savePlaylist()}
            disabled={busy || !name.trim() || selected.length === 0}
          >
            {busy ? "Saving…" : editingId ? "Save playlist" : "Create playlist"}
          </button>
          {editingId ? (
            <button
              className="btn btn-ghost"
              type="button"
              onClick={() => savePlaylist({ push: true })}
              disabled={busy || !name.trim() || selected.length === 0}
            >
              Save & push
            </button>
          ) : null}
        </div>
        {selected.length > 0 && !busy ? (
          <div style={{ color: "var(--accent)", fontSize: "0.9rem" }}>
            {selected.length} item(s) selected — tap Save to keep them on the playlist.
          </div>
        ) : null}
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
                  {playlist.items.length === 0 ? " · empty — player will wait" : ""}
                </div>
              </div>
              <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                <button className="btn btn-ghost" type="button" onClick={() => startEdit(playlist)}>
                  Edit
                </button>
                <button
                  className="btn btn-primary"
                  type="button"
                  disabled={busy || playlist.items.length === 0}
                  onClick={() => pushPlaylist(playlist.id)}
                >
                  Push to screens
                </button>
                <button className="btn btn-danger" type="button" onClick={() => remove(playlist.id)}>
                  Delete
                </button>
              </div>
            </div>
            {playlist.items.length === 0 ? (
              <div style={{ color: "#ffb4b4", fontSize: "0.9rem" }}>
                No media saved on this playlist. Tap Edit, select files, then Save.
              </div>
            ) : (
              <ol style={{ margin: 0, paddingLeft: "1.2rem", color: "var(--muted)" }}>
                {playlist.items.map((item) => (
                  <li key={item.id}>
                    {item.media.filename} ({item.media.type}
                    {item.media.type === "image" ? ` · ${Math.round(item.durationMs / 1000)}s` : ""})
                  </li>
                ))}
              </ol>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
