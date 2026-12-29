"use client";

import { FormEvent, useCallback, useEffect, useState, type CSSProperties } from "react";

type AboutPublic = {
  builtBy: string;
  phone: string;
  country: string;
  email: string;
  company: string;
};

const EMPTY: AboutPublic = {
  builtBy: "Rami Ghabboun",
  phone: "+972 546836467",
  country: "Israel",
  email: "RamiX.Ghabboun@alter.comn",
  company: "",
};

export default function AboutPage() {
  const [about, setAbout] = useState<AboutPublic>(EMPTY);
  const [form, setForm] = useState({ country: "", email: "", company: "" });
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
      setForm({
        country: data.country,
        email: data.email,
        company: data.company || "",
      });
    }
    if (meRes.ok) {
      const me = await meRes.json();
      setIsAdmin(me.role === "admin");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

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
        body: JSON.stringify({
          country: form.country,
          email: form.email,
          company: form.company,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");
      setAbout(data);
      setForm({
        country: data.country,
        email: data.email,
        company: data.company || "",
      });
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

  return (
    <div className="fade-up" style={{ display: "grid", gap: "1.25rem", maxWidth: 640 }}>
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
          {isAdmin ? ". Admins can edit country, email, and company." : "."}
        </p>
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

        {isAdmin ? (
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
            <button className="btn btn-primary" type="submit" disabled={busy} style={{ justifySelf: "start" }}>
              {busy ? "Saving…" : "Save"}
            </button>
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
            {about.company ? (
              <div style={rowStyle}>
                <div style={{ color: "var(--muted)", fontSize: "0.85rem" }}>Company</div>
                <div style={{ fontWeight: 600 }}>{about.company}</div>
              </div>
            ) : null}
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
