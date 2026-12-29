import { prisma } from "@/lib/prisma";
import { publicBaseUrl } from "@/lib/config";
import { DownloadClient } from "./DownloadClient";

export const dynamic = "force-dynamic";

export default async function PublicDownloadPage() {
  const latest =
    (await prisma.apkRelease.findFirst({ where: { isLatest: true } })) ||
    (await prisma.apkRelease.findFirst({ orderBy: { versionCode: "desc" } }));

  const base = publicBaseUrl();
  const downloadUrl = latest ? `${base}/api/apk/${latest.id}/download` : null;
  const pageUrl = `${base}/download`;

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        padding: "2rem",
      }}
    >
      <div className="panel fade-up" style={{ width: "min(520px, 100%)", padding: "1.75rem" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.85rem", marginBottom: "1.2rem" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="G-Tech" width={48} height={48} />
          <div>
            <div
              style={{
                fontFamily: "var(--font-display)",
                fontWeight: 800,
                fontSize: "1.45rem",
                letterSpacing: "-0.03em",
              }}
            >
              G-Tech Digital Signage
            </div>
            <div style={{ color: "var(--muted)", fontSize: "0.9rem" }}>Android player download</div>
          </div>
        </div>

        <DownloadClient
          hasApk={Boolean(latest)}
          versionName={latest?.versionName || null}
          versionCode={latest?.versionCode || null}
          notes={latest?.notes || ""}
          downloadUrl={downloadUrl}
          pageUrl={pageUrl}
          sizeBytes={latest?.sizeBytes || 0}
        />
      </div>
    </main>
  );
}
