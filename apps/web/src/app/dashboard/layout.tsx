"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

const links = [
  { href: "/dashboard", label: "Screens" },
  { href: "/dashboard/media", label: "Media" },
  { href: "/dashboard/playlists", label: "Playlists" },
  { href: "/dashboard/downloads", label: "Downloads" },
  { href: "/dashboard/updates", label: "Updates" },
  { href: "/dashboard/users", label: "Users" },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div style={{ minHeight: "100vh", display: "grid", gridTemplateRows: "auto 1fr" }}>
      <header
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "1rem",
          padding: "1.1rem 1.5rem",
          borderBottom: "1px solid var(--line)",
          background: "rgba(11, 18, 16, 0.7)",
          backdropFilter: "blur(12px)",
          position: "sticky",
          top: 0,
          zIndex: 20,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "1.5rem" }}>
          <Link
            href="/dashboard"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.65rem",
              fontFamily: "var(--font-display)",
              fontWeight: 800,
              fontSize: "1.05rem",
              letterSpacing: "-0.02em",
              lineHeight: 1.15,
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.svg" alt="G-Tech" width={36} height={36} />
            <span>
              G-Tech
              <span style={{ display: "block", fontSize: "0.78rem", fontWeight: 650, color: "var(--muted)" }}>
                Digital Signage
              </span>
            </span>
          </Link>
          <nav style={{ display: "flex", gap: "0.35rem" }}>
            {links.map((link) => {
              const active =
                link.href === "/dashboard"
                  ? pathname === "/dashboard"
                  : pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  style={{
                    padding: "0.45rem 0.85rem",
                    borderRadius: 999,
                    color: active ? "#1a1405" : "var(--muted)",
                    background: active
                      ? "linear-gradient(135deg, #e0b12a, #c48910)"
                      : "transparent",
                    fontWeight: 600,
                    fontSize: "0.92rem",
                  }}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </div>
        <button className="btn btn-ghost" onClick={logout} type="button">
          Log out
        </button>
      </header>
      <div style={{ padding: "1.5rem", width: "min(1200px, 100%)", margin: "0 auto" }}>
        {children}
      </div>
    </div>
  );
}
