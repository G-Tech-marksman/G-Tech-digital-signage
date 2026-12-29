"use client";

import { FormEvent, useEffect, useState } from "react";
import { useBranding, type BrandingPublic } from "@/lib/useBranding";

export default function BrandingPage() {
  const { branding, reload } = useBranding();
  const [form, setForm] = useState<BrandingPublic>(branding);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploadBusy, setUploadBusy] = useState<string | null>(null);

  useEffect(() => {
    setForm(branding);
  }, [branding]);

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch("/api/branding", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyName: form.companyName,
          productName: form.productName,
          tagline: form.tagline,
          accentColor: form.accentColor,
          accentColor2: form.accentColor2,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");
      setForm(data);
      setMessage("Branding saved");
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  async function upload(kind: "logo" | "logoFull" | "icon", file: File | null) {
    if (!file) return;
    setUploadBusy(kind);
    setError("");
    setMessage("");
    try {
      const body = new FormData();
      body.set("kind", kind);
      body.set("file", file);
      const res = await fetch("/api/branding/upload", { method: "POST", body });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setForm(data);
      setMessage(
        kind === "logo"
          ? "Square logo updated"
          : kind === "logoFull"
            ? "Full logo updated"
            : "Icon / favicon updated"
      );
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploadBusy(null);
    }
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
          Branding
        </h1>
        <p style={{ color: "var(--muted)", margin: "0.4rem 0 0" }}>
          Register your company name, colors, and upload logos/icons used across login, dashboard, and
          download pages.
        </p>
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

      <div className="panel" style={{ padding: "1.2rem", display: "grid", gap: "1rem" }}>
        <div style={{ fontWeight: 700 }}>Live preview</div>
        <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap", alignItems: "center" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={form.logoUrl}
            alt="Logo"
            width={56}
            height={56}
            style={{ objectFit: "contain", borderRadius: 12, background: "rgba(0,0,0,0.25)" }}
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={form.logoFullUrl}
            alt="Full logo"
            style={{ height: 40, width: "auto", maxWidth: 220, objectFit: "contain" }}
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={form.iconUrl}
            alt="Icon"
            width={32}
            height={32}
            style={{ objectFit: "contain", borderRadius: 8 }}
          />
          <div>
            <div style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: "1.2rem" }}>
              {form.companyName}
            </div>
            <div style={{ color: "var(--muted)" }}>{form.productName}</div>
          </div>
        </div>
      </div>

      <form className="panel" onSubmit={save} style={{ padding: "1.2rem", display: "grid", gap: "0.85rem" }}>
        <div style={{ fontWeight: 700 }}>Company details</div>
        <div style={{ display: "grid", gap: "0.75rem", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))" }}>
          <label style={{ display: "grid", gap: "0.35rem" }}>
            <span style={{ fontSize: "0.85rem", color: "var(--muted)" }}>Company name</span>
            <input
              className="input"
              value={form.companyName}
              onChange={(e) => setForm({ ...form, companyName: e.target.value })}
              required
            />
          </label>
          <label style={{ display: "grid", gap: "0.35rem" }}>
            <span style={{ fontSize: "0.85rem", color: "var(--muted)" }}>Product name</span>
            <input
              className="input"
              value={form.productName}
              onChange={(e) => setForm({ ...form, productName: e.target.value })}
            />
          </label>
          <label style={{ display: "grid", gap: "0.35rem" }}>
            <span style={{ fontSize: "0.85rem", color: "var(--muted)" }}>Accent color</span>
            <input
              className="input"
              type="color"
              value={form.accentColor}
              onChange={(e) => setForm({ ...form, accentColor: e.target.value.toUpperCase() })}
              style={{ height: 44, padding: 4 }}
            />
          </label>
          <label style={{ display: "grid", gap: "0.35rem" }}>
            <span style={{ fontSize: "0.85rem", color: "var(--muted)" }}>Accent color 2</span>
            <input
              className="input"
              type="color"
              value={form.accentColor2}
              onChange={(e) => setForm({ ...form, accentColor2: e.target.value.toUpperCase() })}
              style={{ height: 44, padding: 4 }}
            />
          </label>
        </div>
        <label style={{ display: "grid", gap: "0.35rem" }}>
          <span style={{ fontSize: "0.85rem", color: "var(--muted)" }}>Login tagline</span>
          <input
            className="input"
            value={form.tagline}
            onChange={(e) => setForm({ ...form, tagline: e.target.value })}
          />
        </label>
        <button className="btn btn-primary" type="submit" disabled={busy} style={{ justifySelf: "start" }}>
          {busy ? "Saving…" : "Save branding"}
        </button>
      </form>

      <div className="panel" style={{ padding: "1.2rem", display: "grid", gap: "1rem" }}>
        <div style={{ fontWeight: 700 }}>Upload icons & logos</div>
        <p style={{ margin: 0, color: "var(--muted)", fontSize: "0.9rem" }}>
          PNG, JPG, WEBP, SVG, or ICO · max 5MB each. Square logo is used in the nav; full logo on login;
          icon is the browser favicon.
        </p>
        {(
          [
            ["logo", "Square logo (nav / app mark)", form.logoUrl],
            ["logoFull", "Full / wordmark logo (login)", form.logoFullUrl],
            ["icon", "Favicon / icon", form.iconUrl],
          ] as const
        ).map(([kind, label, preview]) => (
          <div
            key={kind}
            style={{
              display: "flex",
              gap: "1rem",
              flexWrap: "wrap",
              alignItems: "center",
              padding: "0.75rem",
              border: "1px solid var(--line)",
              borderRadius: 12,
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={preview}
              alt={label}
              width={kind === "logoFull" ? undefined : 48}
              height={48}
              style={{
                width: kind === "logoFull" ? "auto" : 48,
                maxWidth: kind === "logoFull" ? 160 : 48,
                objectFit: "contain",
                background: "rgba(0,0,0,0.2)",
                borderRadius: 8,
              }}
            />
            <div style={{ flex: "1 1 180px" }}>
              <div style={{ fontWeight: 600 }}>{label}</div>
              <input
                type="file"
                accept="image/*,.svg,.ico"
                disabled={uploadBusy === kind}
                onChange={(e) => {
                  upload(kind, e.target.files?.[0] || null);
                  e.target.value = "";
                }}
              />
            </div>
            {uploadBusy === kind ? <span style={{ color: "var(--accent)" }}>Uploading…</span> : null}
          </div>
        ))}
      </div>
    </div>
  );
}
