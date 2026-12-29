"use client";

import { useCallback, useEffect, useState } from "react";
import type { Playlist, Site } from "@/lib/types";

function statusBadge(status: string) {
  if (status === "online") return "badge badge-online";
  if (status === "unpaired") return "badge badge-unpaired";
  return "badge badge-offline";
}

export default function SitesPage() {
  const [sites, setSites] = useState<Site[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [name, setName] = useState("");
  const [notes, setNotes] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [pushPlaylistBySite, setPushPlaylistBySite] = useState<Record<string, string>>({});
  const [orientationBySite, setOrientationBySite] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const [sRes, pRes] = await Promise.all([fetch("/api/sites"), fetch("/api/playlists")]);
    if (sRes.ok) setSites(await sRes.json());
    if (pRes.ok) setPlaylists(await pRes.json());
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function createSite() {
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch("/api/sites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name || "New Site", notes }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      setName("");
      setNotes("");
      setMessage(`Site created: ${data.name}`);
      await load();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function removeSite(id: string) {
    if (!confirm("Delete this site? Screens stay, but are unassigned from the site.")) return;
    await fetch(`/api/sites/${id}`, { method: "DELETE" });
    await load();
  }

  async function pushToSite(siteId: string) {
    const playlistId = pushPlaylistBySite[siteId];
    if (!playlistId) {
      setMessage("Choose a playlist first");
      return;
    }
    const orientation = orientationBySite[siteId] || "horizontal";
    const res = await fetch(`/api/sites/${siteId}/push`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ playlistId, orientation }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMessage(data.error || "Push failed");
      return;
    }
    setMessage(`Pushed ${orientation} to ${data.pushed} screen(s) at this site`);
    await load();
  }

  async function stopSite(siteId: string) {
    const res = await fetch(`/api/sites/${siteId}/stop`, { method: "POST" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMessage(data.error || "Stop failed");
      return;
    }
    setMessage(`Stopped ${data.stopped} screen(s) at this site`);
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
          Sites
        </h1>
        <p style={{ color: "var(--muted)", margin: "0.4rem 0 0" }}>
          Group devices by location and push a playlist to every screen at that site.
        </p>
      </div>

      <div className="panel" style={{ padding: "1.1rem", display: "grid", gap: "0.75rem" }}>
        <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
          <input
            className="input"
            style={{ flex: "1 1 220px" }}
            placeholder="Site name (e.g. Main Branch)"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <input
            className="input"
            style={{ flex: "1 1 260px" }}
            placeholder="Notes (optional)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
          <button className="btn btn-primary" type="button" disabled={busy} onClick={createSite}>
            Add site
          </button>
        </div>
      </div>

      {message ? (
        <div className="panel" style={{ padding: "0.9rem 1.1rem", color: "var(--accent)" }}>
          {message}
        </div>
      ) : null}

      <div style={{ display: "grid", gap: "0.85rem" }}>
        {sites.length === 0 ? (
          <div className="panel" style={{ padding: "2rem", color: "var(--muted)" }}>
            No sites yet. Create a site, then assign screens to it from the Screens page.
          </div>
        ) : (
          sites.map((site) => (
            <div key={site.id} className="panel" style={{ padding: "1.1rem 1.2rem", display: "grid", gap: "0.9rem" }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: "1rem",
                  flexWrap: "wrap",
                  alignItems: "flex-start",
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: "1.15rem" }}>{site.name}</div>
                  <div style={{ color: "var(--muted)", fontSize: "0.85rem", marginTop: 4 }}>
                    {site._count?.screens ?? site.screens?.length ?? 0} screen(s)
                    {site.notes ? ` · ${site.notes}` : ""}
                  </div>
                </div>
                <button className="btn btn-danger" type="button" onClick={() => removeSite(site.id)}>
                  Delete site
                </button>
              </div>

              <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap", alignItems: "center" }}>
                <select
                  className="input"
                  style={{ width: "auto", minWidth: 160 }}
                  value={orientationBySite[site.id] || "horizontal"}
                  onChange={(e) =>
                    setOrientationBySite((prev) => ({ ...prev, [site.id]: e.target.value }))
                  }
                >
                  <option value="horizontal">Horizontal</option>
                  <option value="vertical">Vertical</option>
                </select>
                <select
                  className="input"
                  style={{ width: "auto", minWidth: 220 }}
                  value={pushPlaylistBySite[site.id] || ""}
                  onChange={(e) =>
                    setPushPlaylistBySite((prev) => ({ ...prev, [site.id]: e.target.value }))
                  }
                >
                  <option value="">Playlist to push…</option>
                  {playlists.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <button
                  className="btn btn-primary"
                  type="button"
                  disabled={!pushPlaylistBySite[site.id] || !(site.screens?.length)}
                  onClick={() => pushToSite(site.id)}
                >
                  Push to site
                </button>
                <button
                  className="btn btn-ghost"
                  type="button"
                  disabled={!(site.screens?.length)}
                  onClick={() => stopSite(site.id)}
                >
                  Stop site
                </button>
              </div>

              {(site.screens?.length ?? 0) === 0 ? (
                <div style={{ color: "var(--muted)", fontSize: "0.9rem" }}>
                  No screens assigned. Open Screens and set a site for each device.
                </div>
              ) : (
                <div style={{ display: "grid", gap: "0.45rem" }}>
                  {site.screens!.map((screen) => (
                    <div
                      key={screen.id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        gap: "0.75rem",
                        flexWrap: "wrap",
                        alignItems: "center",
                        padding: "0.55rem 0.7rem",
                        borderRadius: 10,
                        background: "rgba(255,255,255,0.03)",
                        border: "1px solid var(--line)",
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 600 }}>{screen.name}</div>
                        <div style={{ color: "var(--muted)", fontSize: "0.8rem" }}>
                          {screen.currentPlaylist
                            ? `Playlist: ${screen.currentPlaylist.name}`
                            : "No playlist"}
                        </div>
                      </div>
                      <span className={statusBadge(screen.status)}>
                        <span className={`dot ${screen.status === "online" ? "pulse" : ""}`} />
                        {screen.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
