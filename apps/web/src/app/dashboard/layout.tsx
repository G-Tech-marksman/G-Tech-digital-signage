"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useBranding } from "@/lib/useBranding";

const links = [
  { href: "/dashboard", label: "Screens" },
  { href: "/dashboard/sites", label: "Sites" },
  { href: "/dashboard/media", label: "Media" },
  { href: "/dashboard/playlists", label: "Playlists" },
  { href: "/dashboard/downloads", label: "Downloads" },
  { href: "/dashboard/branding", label: "Branding" },
  { href: "/dashboard/updates", label: "Updates" },
  { href: "/dashboard/users", label: "Users" },
  { href: "/dashboard/about", label: "About" },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { branding } = useBranding();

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
          background: "rgba(7, 17, 31, 0.78)",
          backdropFilter: "blur(12px)",
          position: "sticky",
          top: 0,
          zIndex: 20,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "1.5rem", flexWrap: "wrap" }}>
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
            <img src={branding.logoUrl} alt={branding.companyName} width={36} height={36} />
            <span>
              {branding.companyName}
              <span style={{ display: "block", fontSize: "0.78rem", fontWeight: 650, color: "var(--muted)" }}>
                {branding.productName}
              </span>
            </span>
          </Link>
          <nav style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap" }}>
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
                    color: active ? "#061018" : "var(--muted)",
                    background: active
                      ? `linear-gradient(135deg, ${branding.accentColor2}, ${branding.accentColor})`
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
