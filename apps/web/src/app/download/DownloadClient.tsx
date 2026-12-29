"use client";

function formatBytes(n: number) {
  if (!n) return "";
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export function DownloadClient(props: {
  hasApk: boolean;
  versionName: string | null;
  versionCode: number | null;
  notes: string;
  downloadUrl: string | null;
  pageUrl: string;
  sizeBytes: number;
}) {
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(
    props.downloadUrl || props.pageUrl
  )}`;

  if (!props.hasApk || !props.downloadUrl) {
    return (
      <div style={{ color: "var(--muted)" }}>
        No APK published yet. An admin can sync the latest build from GitHub in{" "}
        <strong>Downloads</strong>.
      </div>
    );
  }

  return (
    <div style={{ display: "grid", gap: "1rem", justifyItems: "center", textAlign: "center" }}>
      <div>
        <div style={{ fontWeight: 700, fontSize: "1.1rem" }}>
          v{props.versionName}{" "}
          <span style={{ color: "var(--muted)", fontWeight: 500 }}>(code {props.versionCode})</span>
        </div>
        <div style={{ color: "var(--muted)", fontSize: "0.9rem", marginTop: 4 }}>
          {formatBytes(props.sizeBytes)} · Android 12+
        </div>
        {props.notes ? (
          <div style={{ color: "var(--muted)", fontSize: "0.85rem", marginTop: 8 }}>{props.notes}</div>
        ) : null}
      </div>

      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={qrUrl}
        alt="QR code to download APK"
        width={220}
        height={220}
        style={{
          borderRadius: 12,
          background: "#fff",
          padding: 10,
          border: "1px solid var(--line)",
        }}
      />
      <div style={{ color: "var(--muted)", fontSize: "0.85rem" }}>
        Scan with your phone/TV to download the player
      </div>

      <a className="btn btn-primary" href={props.downloadUrl}>
        Download APK
      </a>
    </div>
  );
}
