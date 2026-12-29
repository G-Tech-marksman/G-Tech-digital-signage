"use client";

import { useCallback, useEffect, useState } from "react";

export type BrandingPublic = {
  companyName: string;
  productName: string;
  tagline: string;
  accentColor: string;
  accentColor2: string;
  logoUrl: string;
  logoFullUrl: string;
  iconUrl: string;
};

const FALLBACK: BrandingPublic = {
  companyName: "Altera Corp",
  productName: "Digital Signage",
  tagline: "Sign in to push content to your screens.",
  accentColor: "#2D9CDB",
  accentColor2: "#7CC4F0",
  logoUrl: "/logo.png",
  logoFullUrl: "/logo-full.png",
  iconUrl: "/icon.png",
};

export function useBranding() {
  const [branding, setBranding] = useState<BrandingPublic>(FALLBACK);
  const [loaded, setLoaded] = useState(false);

  const reload = useCallback(async () => {
    try {
      const res = await fetch("/api/branding", { cache: "no-store" });
      if (res.ok) {
        setBranding(await res.json());
      }
    } catch {
      // keep fallback
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  useEffect(() => {
    if (!loaded) return;
    const root = document.documentElement;
    root.style.setProperty("--accent", branding.accentColor);
    root.style.setProperty("--accent-2", branding.accentColor2);
    root.style.setProperty("--warn", branding.accentColor);
    let link = document.querySelector("link[rel='icon']") as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement("link");
      link.rel = "icon";
      document.head.appendChild(link);
    }
    link.href = branding.iconUrl;
    document.title = `${branding.companyName} ${branding.productName}`;
  }, [branding, loaded]);

  return { branding, loaded, reload };
}
