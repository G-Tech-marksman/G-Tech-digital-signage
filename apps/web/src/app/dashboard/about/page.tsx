"use client";

import { FormEvent, useCallback, useEffect, useState, type CSSProperties } from "react";
import { hrefForOptionalUrl } from "@/lib/about";

type AboutPublic = {
  builtBy: string;
  phone: string;
  country: string;
  email: string;
  company: string;
  website: string;
  linkedin: string;
};

const EMPTY: AboutPublic = {
  builtBy: "Rami Ghabboun",
  phone: "+972 546836467",
  country: "Israel",
  email: "RamiX.Ghabboun@alter.comn",
  company: "",
  website: "",
  linkedin: "",
};

function formFromAbout(data: AboutPublic) {
  return {
    country: data.country,
    email: data.email,
    company: data.company || "",
    website: data.website || "",
    linkedin: data.linkedin || "",
  };
}

export default function AboutPage() {
  const [about, setAbout] = useState<AboutPublic>(EMPTY);
  const [form, setForm] = useState(formFromAbout(EMPTY));
  const [editing, setEditing] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const [aboutRes, meRes] = await Promise.all([
      fetch("/api/about"),
      fetch("/api/auth/me"),
    ]);
    if (aboutRes.ok) {
      const data: AboutPublic = await aboutRes.json();
      setAbout(data);
      setForm(formFromAbout(data));
    }
    if (meRes.ok) {
      const me = await meRes.json();
      setIsAdmin(me.role === "admin");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function startEdit() {
    setForm(formFromAbout(about));
    setEditing(true);
    setMessage("");
    setError("");
  }

  function cancelEdit() {
    setForm(formFromAbout(about));
    setEditing(false);
    setError("");
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!isAdmin) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch("/api/about", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");
      setAbout(data);
      setForm(formFromAbout(data));
      setEditing(false);
      setMessage("About details saved");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  const rowStyle: CSSProperties = {
    display: "grid",
    gap: "0.35rem",
  };

  const websiteHref = hrefForOptionalUrl(about.website);
  const linkedinHref = hrefForOptionalUrl(about.linkedin);

  return (
    <div className="fade-up" style={{ display: "grid", gap: "1.25rem", maxWidth: 640 }}>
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
          <h1
            style={{
              margin: 0,
              fontFamily: "var(--font-display)",
              fontSize: "2rem",
              letterSpacing: "-0.03em",
            }}
          >
            About
          </h1>
          <p style={{ color: "var(--muted)", margin: "0.4rem 0 0" }}>
            Product and contact information
            {isAdmin
              ? ". Tap Edit to change country, email, company, website, or LinkedIn."
              : "."}
          </p>
        </div>
        {isAdmin && !editing ? (
          <button className="btn btn-primary" type="button" onClick={startEdit}>
            Edit
          </button>
        ) : null}
      </div>

      <div className="panel" style={{ padding: "1.25rem", display: "grid", gap: "1rem" }}>
        <div style={rowStyle}>
          <div style={{ color: "var(--muted)", fontSize: "0.85rem" }}>Built by</div>
          <div style={{ fontWeight: 700, fontSize: "1.05rem" }}>{about.builtBy}</div>
        </div>

        <div style={rowStyle}>
          <div style={{ color: "var(--muted)", fontSize: "0.85rem" }}>Phone</div>
          <div style={{ fontWeight: 600 }}>
            <a href={`tel:${about.phone.replace(/\s/g, "")}`} style={{ color: "inherit" }}>
              {about.phone}
            </a>
          </div>
        </div>

        {editing && isAdmin ? (
          <form onSubmit={save} style={{ display: "grid", gap: "1rem" }}>
            <label style={rowStyle}>
              <span style={{ color: "var(--muted)", fontSize: "0.85rem" }}>Country</span>
              <input
                className="input"
                value={form.country}
                onChange={(e) => setForm((f) => ({ ...f, country: e.target.value }))}
                required
              />
            </label>
            <label style={rowStyle}>
              <span style={{ color: "var(--muted)", fontSize: "0.85rem" }}>Email</span>
              <input
                className="input"
                type="email"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                required
              />
            </label>
            <label style={rowStyle}>
              <span style={{ color: "var(--muted)", fontSize: "0.85rem" }}>
                Company <span style={{ opacity: 0.7 }}>(optional)</span>
              </span>
              <input
                className="input"
                value={form.company}
                onChange={(e) => setForm((f) => ({ ...f, company: e.target.value }))}
                placeholder="Company name"
              />
            </label>
            <label style={rowStyle}>
              <span style={{ color: "var(--muted)", fontSize: "0.85rem" }}>
                Website <span style={{ opacity: 0.7 }}>(optional)</span>
              </span>
              <input
                className="input"
                type="url"
                value={form.website}
                onChange={(e) => setForm((f) => ({ ...f, website: e.target.value }))}
                placeholder="https://altera.com"
              />
            </label>
            <label style={rowStyle}>
              <span style={{ color: "var(--muted)", fontSize: "0.85rem" }}>
                LinkedIn profile <span style={{ opacity: 0.7 }}>(optional)</span>
              </span>
              <input
                className="input"
                type="url"
                value={form.linkedin}
                onChange={(e) => setForm((f) => ({ ...f, linkedin: e.target.value }))}
                placeholder="https://www.linkedin.com/in/your-profile"
              />
            </label>
            <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
              <button className="btn btn-primary" type="submit" disabled={busy}>
                {busy ? "Saving…" : "Save"}
              </button>
              <button className="btn btn-ghost" type="button" disabled={busy} onClick={cancelEdit}>
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <>
            <div style={rowStyle}>
              <div style={{ color: "var(--muted)", fontSize: "0.85rem" }}>Country</div>
              <div style={{ fontWeight: 600 }}>{about.country}</div>
            </div>
            <div style={rowStyle}>
              <div style={{ color: "var(--muted)", fontSize: "0.85rem" }}>Email</div>
              <div style={{ fontWeight: 600 }}>
                <a href={`mailto:${about.email}`} style={{ color: "inherit" }}>
                  {about.email}
                </a>
              </div>
            </div>
            <div style={rowStyle}>
              <div style={{ color: "var(--muted)", fontSize: "0.85rem" }}>Company</div>
              <div style={{ fontWeight: 600, color: about.company ? undefined : "var(--muted)" }}>
                {about.company || "—"}
              </div>
            </div>
            <div style={rowStyle}>
              <div style={{ color: "var(--muted)", fontSize: "0.85rem" }}>Website</div>
              <div style={{ fontWeight: 600, color: websiteHref ? undefined : "var(--muted)" }}>
                {websiteHref ? (
                  <a href={websiteHref} target="_blank" rel="noopener noreferrer" style={{ color: "inherit" }}>
                    {about.website}
                  </a>
                ) : (
                  "—"
                )}
              </div>
            </div>
            <div style={rowStyle}>
              <div style={{ color: "var(--muted)", fontSize: "0.85rem" }}>LinkedIn</div>
              <div style={{ fontWeight: 600, color: linkedinHref ? undefined : "var(--muted)" }}>
                {linkedinHref ? (
                  <a href={linkedinHref} target="_blank" rel="noopener noreferrer" style={{ color: "inherit" }}>
                    {about.linkedin}
                  </a>
                ) : (
                  "—"
                )}
              </div>
            </div>
          </>
        )}
      </div>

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
    </div>
  );
}