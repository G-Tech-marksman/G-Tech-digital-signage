"use client";

import { FormEvent, useEffect, useState } from "react";
import { useBranding } from "@/lib/useBranding";

const EMAIL_KEY = "altera.signage.savedEmail";
const PASSWORD_KEY = "altera.signage.savedPassword";
const REMEMBER_KEY = "altera.signage.rememberLogin";

export default function LoginPage() {
  const { branding } = useBranding();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const savedRemember = localStorage.getItem(REMEMBER_KEY) === "1";
      setRemember(savedRemember);
      if (savedRemember) {
        setEmail(localStorage.getItem(EMAIL_KEY) || "");
        setPassword(localStorage.getItem(PASSWORD_KEY) || "");
      }
    } catch {
      // ignore storage errors
    }
    setReady(true);
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Login failed");

      try {
        if (remember) {
          localStorage.setItem(REMEMBER_KEY, "1");
          localStorage.setItem(EMAIL_KEY, email.trim());
          localStorage.setItem(PASSWORD_KEY, password);
        } else {
          localStorage.removeItem(REMEMBER_KEY);
          localStorage.removeItem(EMAIL_KEY);
          localStorage.removeItem(PASSWORD_KEY);
        }
      } catch {
        // ignore storage errors
      }

      window.location.assign("/dashboard");
      return;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        padding: "2rem",
      }}
    >
      <div className="panel fade-up" style={{ width: "min(420px, 100%)", padding: "2rem" }}>
        <div style={{ marginBottom: "1.75rem" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.85rem", flexWrap: "wrap" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={branding.logoFullUrl}
              alt={branding.companyName}
              height={36}
              style={{ width: "auto", maxWidth: 180, objectFit: "contain" }}
            />
            <div
              style={{
                fontFamily: "var(--font-display)",
                fontSize: "1.35rem",
                fontWeight: 800,
                letterSpacing: "-0.03em",
                lineHeight: 1.15,
              }}
            >
              {branding.companyName}
              <br />
              <span style={{ fontSize: "0.95rem", fontWeight: 650, color: "var(--muted)" }}>
                {branding.productName}
              </span>
            </div>
          </div>
          <p style={{ color: "var(--muted)", margin: "0.75rem 0 0" }}>{branding.tagline}</p>
        </div>

        <form onSubmit={onSubmit} style={{ display: "grid", gap: "0.9rem" }}>
          <label style={{ display: "grid", gap: "0.35rem" }}>
            <span style={{ fontSize: "0.85rem", color: "var(--muted)" }}>Email / username</span>
            <input
              id="login-email"
              name="email"
              className="input"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              required
            />
          </label>
          <label style={{ display: "grid", gap: "0.35rem" }}>
            <span style={{ fontSize: "0.85rem", color: "var(--muted)" }}>Password</span>
            <input
              id="login-password"
              name="password"
              className="input"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              required
            />
          </label>
          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.55rem",
              color: "var(--muted)",
              fontSize: "0.9rem",
              userSelect: "none",
            }}
          >
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              disabled={!ready}
            />
            Save username and password on this device
          </label>
          {error ? <div style={{ color: "#ffb4b4", fontSize: "0.9rem" }}>{error}</div> : null}
          <button className="btn btn-primary" type="submit" disabled={loading}>
            {loading ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </div>
    </main>
  );
}
