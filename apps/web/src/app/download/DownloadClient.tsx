"use client";

import { useBranding } from "@/lib/useBranding";

type Props = {
  hasApk: boolean;
  versionName: string | null;
  versionCode: number | null;
  notes: string;
  downloadUrl: string | null;
  pageUrl: string;
  sizeBytes: number;
};

export function DownloadClient(props: Props) {
  const { branding } = useBranding();
  const qrTarget = props.downloadUrl || props.pageUrl;
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(
    qrTarget
  )}`;

  return (
    <div style={{ display: "grid", gap: "1rem" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "0.85rem", marginBottom: "0.2rem" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={branding.logoFullUrl}
          alt={branding.companyName}
          height={32}
          style={{ width: "auto", maxWidth: 160, objectFit: "contain" }}
        />
        <div>
          <div
            style={{
              fontFamily: "var(--font-display)",
              fontWeight: 800,
              fontSize: "1.45rem",
              letterSpacing: "-0.03em",
            }}
          >
            {branding.companyName}
          </div>
          <div style={{ color: "var(--muted)", fontSize: "0.9rem" }}>
            {branding.productName} · Android player
          </div>
        </div>
      </div>

      {props.hasApk ? (
        <>
          <div style={{ color: "var(--muted)", fontSize: "0.95rem" }}>
            Version {props.versionName}
            {props.versionCode != null ? ` (${props.versionCode})` : ""}
            {props.sizeBytes
              ? ` · ${(props.sizeBytes / (1024 * 1024)).toFixed(1)} MB`
              : ""}
          </div>
          {props.notes ? (
            <pre
              style={{
                margin: 0,
                whiteSpace: "pre-wrap",
                color: "var(--muted)",
                fontFamily: "var(--font-body)",
                fontSize: "0.9rem",
              }}
            >
              {props.notes}
            </pre>
          ) : null}
          {props.downloadUrl ? (
            <a className="btn btn-primary" href={props.downloadUrl} style={{ justifySelf: "start" }}>
              Download APK
            </a>
          ) : null}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={qrUrl}
            alt="QR code to download APK"
            width={220}
            height={220}
            style={{ borderRadius: 12, background: "#fff", padding: 8 }}
          />
          <div style={{ color: "var(--muted)", fontSize: "0.85rem" }}>
            Scan to download on a phone or TV stick
          </div>
        </>
      ) : (
        <div style={{ color: "var(--muted)" }}>
          No APK published yet. An admin can sync from GitHub or upload one in Downloads.
        </div>
      )}
    </div>
  );
}
