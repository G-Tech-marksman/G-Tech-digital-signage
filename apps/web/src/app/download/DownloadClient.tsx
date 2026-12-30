"use client";

import { useBranding } from "@/lib/useBranding";

type ApkInfo = {
  versionName: string;
  versionCode: number;
  notes: string;
  downloadUrl: string;
  sizeBytes: number;
};

type Props = {
  pageUrl: string;
  player: ApkInfo | null;
  t982: ApkInfo | null;
  manager: ApkInfo | null;
};

function formatMb(n: number) {
  return n ? `${(n / (1024 * 1024)).toFixed(1)} MB` : "";
}

function ApkCard({
  title,
  subtitle,
  apk,
  pageUrl,
}: {
  title: string;
  subtitle: string;
  apk: ApkInfo | null;
  pageUrl: string;
}) {
  const qrTarget = apk?.downloadUrl || pageUrl;
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(
    qrTarget
  )}`;

  return (
    <div
      style={{
        display: "grid",
        gap: "0.75rem",
        padding: "1rem",
        borderRadius: 14,
        border: "1px solid var(--line)",
        background: "rgba(0,0,0,0.18)",
      }}
    >
      <div>
        <div style={{ fontWeight: 700 }}>{title}</div>
        <div style={{ color: "var(--muted)", fontSize: "0.85rem" }}>{subtitle}</div>
      </div>
      {apk ? (
        <>
          <div style={{ color: "var(--muted)", fontSize: "0.9rem" }}>
            Version {apk.versionName} ({apk.versionCode})
            {apk.sizeBytes ? ` · ${formatMb(apk.sizeBytes)}` : ""}
          </div>
          {apk.notes ? (
            <pre
              style={{
                margin: 0,
                whiteSpace: "pre-wrap",
                color: "var(--muted)",
                fontFamily: "var(--font-body)",
                fontSize: "0.85rem",
              }}
            >
              {apk.notes}
            </pre>
          ) : null}
          <a className="btn btn-primary" href={apk.downloadUrl} style={{ justifySelf: "start" }}>
            Download APK
          </a>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={qrUrl}
            alt={`QR code for ${title}`}
            width={180}
            height={180}
            style={{ borderRadius: 12, background: "#fff", padding: 8 }}
          />
        </>
      ) : (
        <div style={{ color: "var(--muted)", fontSize: "0.9rem" }}>
          Not published yet. An admin can sync from GitHub or upload in Downloads.
        </div>
      )}
    </div>
  );
}

export function DownloadClient(props: Props) {
  const { branding } = useBranding();

  return (
    <div style={{ display: "grid", gap: "1.15rem" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "0.85rem" }}>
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
            {branding.productName} · Android downloads
          </div>
        </div>
      </div>

      <ApkCard
        title="Player app"
        subtitle="For screens and TV sticks"
        apk={props.player}
        pageUrl={props.pageUrl}
      />
      <ApkCard
        title="Player app (T982)"
        subtitle="This APK is for Android 11 to 14 versions only (Amlogic T982 boards)"
        apk={props.t982}
        pageUrl={props.pageUrl}
      />
      <ApkCard
        title="Management app"
        subtitle="Configure server address/port and open the dashboard"
        apk={props.manager}
        pageUrl={props.pageUrl}
      />
    </div>
  );
}
