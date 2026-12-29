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
