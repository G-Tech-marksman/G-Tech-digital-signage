"use client";

import { useCallback, useEffect, useState } from "react";
import type { Playlist, Screen } from "@/lib/types";

function statusBadge(status: string) {
  if (status === "online") return "badge badge-online";
  if (status === "unpaired") return "badge badge-unpaired";
  return "badge badge-offline";
}

export default function ScreensPage() {
  const [screens, setScreens] = useState<Screen[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [orientationByScreen, setOrientationByScreen] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const [sRes, pRes] = await Promise.all([
      fetch("/api/screens"),
      fetch("/api/playlists"),
    ]);
    if (sRes.ok) {
      const list: Screen[] = await sRes.json();
      setScreens(list);
      setOrientationByScreen((prev) => {
        const next = { ...prev };
        for (const s of list) {
          if (!next[s.id]) next[s.id] = s.orientation || "horizontal";
        }
        return next;
      });
    }
    if (pRes.ok) setPlaylists(await pRes.json());
  }, []);

  useEffect(() => {
    load();
    const proto = window.location.protocol === "https:" ? "wss" : "ws";
    const ws = new WebSocket(`${proto}://${window.location.host}/ws`);
    ws.onopen = () => ws.send(JSON.stringify({ type: "dashboard_hello" }));
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === "screen_status" || msg.type === "screen_update") {
          load();
        }
      } catch {
        // ignore
      }
    };
    const poll = setInterval(load, 15000);
    return () => {
      ws.close();
      clearInterval(poll);
    };
  }, [load]);

  async function createScreen() {
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch("/api/screens", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name || "Lobby Screen" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      setName("");
      setMessage(`Pairing code: ${data.pairingCode}`);
      await load();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function assign(screenId: string, playlistId: string) {
    const orientation = orientationByScreen[screenId] || "horizontal";
    const res = await fetch(`/api/screens/${screenId}/assign`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ playlistId: playlistId || null, push: true, orientation }),
    });
    if (!res.ok) {
      const data = await res.json();
      setMessage(data.error || "Assign failed");
      return;
    }
    setMessage(`Playlist pushed (${orientation})`);
    await load();
  }

  async function stopPlaying(screenId: string) {
    const res = await fetch(`/api/screens/${screenId}/stop`, { method: "POST" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setMessage(data.error || "Stop failed");
      return;
    }
    setMessage("Playback stopped on screen");
  }

  async function resetPairing(id: string) {
    await fetch(`/api/screens/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resetPairing: true }),
    });
    await load();
  }

  async function remove(id: string) {
    if (!confirm("Delete this screen?")) return;
    await fetch(`/api/screens/${id}`, { method: "DELETE" });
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
          Screens
        </h1>
        <p style={{ color: "var(--muted)", margin: "0.4rem 0 0" }}>
          Pair Android players, choose horizontal or vertical, then push a playlist.
        </p>
      </div>

      <div className="panel" style={{ padding: "1.1rem", display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
        <input
          className="input"
          style={{ flex: "1 1 220px" }}
          placeholder="Screen name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button className="btn btn-primary" type="button" disabled={busy} onClick={createScreen}>
          Add screen
        </button>
      </div>

      {message ? (
        <div className="panel" style={{ padding: "0.9rem 1.1rem", color: "var(--accent)" }}>
          {message}
        </div>
      ) : null}

      <div style={{ display: "grid", gap: "0.85rem" }}>
        {screens.length === 0 ? (
          <div className="panel" style={{ padding: "2rem", color: "var(--muted)" }}>
            No screens yet. Add one, then enter the pairing code on the Android app.
          </div>
        ) : (
          screens.map((screen) => (
            <div
              key={screen.id}
              className="panel"
              style={{
                padding: "1.1rem 1.2rem",
                display: "grid",
                gap: "0.85rem",
                gridTemplateColumns: "1fr",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: "1rem",
                  flexWrap: "wrap",
                  alignItems: "center",
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: "1.1rem" }}>{screen.name}</div>
                  <div style={{ color: "var(--muted)", fontSize: "0.85rem", marginTop: 4 }}>
                    {screen.currentPlaylist
                      ? `Playlist: ${screen.currentPlaylist.name} · rev ${screen.playlistRevision}`
                      : "No playlist assigned"}
                    {` · ${(orientationByScreen[screen.id] || screen.orientation || "horizontal") === "vertical" ? "vertical" : "horizontal"}`}
                    {screen.lastSeenAt
                      ? ` · last seen ${new Date(screen.lastSeenAt).toLocaleString()}`
                      : ""}
                  </div>
                </div>
                <span className={statusBadge(screen.status)}>
                  <span className={`dot ${screen.status === "online" ? "pulse" : ""}`} />
                  {screen.status}
                </span>
              </div>

              {screen.pairingCode ? (
                <div
                  style={{
                    fontFamily: "var(--font-display)",
                    fontSize: "1.8rem",
                    letterSpacing: "0.28em",
                    fontWeight: 800,
                    color: "var(--accent)",
                  }}
                >
                  {screen.pairingCode}
                </div>
              ) : null}

              <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap", alignItems: "center" }}>
                <select
                  className="input"
                  style={{ width: "auto", minWidth: 160 }}
                  value={orientationByScreen[screen.id] || screen.orientation || "horizontal"}
                  onChange={(e) =>
                    setOrientationByScreen((prev) => ({ ...prev, [screen.id]: e.target.value }))
                  }
                >
                  <option value="horizontal">Horizontal</option>
                  <option value="vertical">Vertical</option>
                </select>
                <select
                  className="input"
                  style={{ width: "auto", minWidth: 220 }}
                  value={screen.currentPlaylistId || ""}
                  onChange={(e) => assign(screen.id, e.target.value)}
                >
                  <option value="">Assign playlist…</option>
                  {playlists.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <button
                  className="btn btn-primary"
                  type="button"
                  disabled={!screen.currentPlaylistId}
                  onClick={() => assign(screen.id, screen.currentPlaylistId || "")}
                >
                  Push now
                </button>
                <button
                  className="btn btn-ghost"
                  type="button"
                  onClick={() => stopPlaying(screen.id)}
                >
                  Stop playing
                </button>
                <button className="btn btn-ghost" type="button" onClick={() => resetPairing(screen.id)}>
                  Reset pairing
                </button>
                <button className="btn btn-danger" type="button" onClick={() => remove(screen.id)}>
                  Delete
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
