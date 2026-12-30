import { prisma } from "@/lib/prisma";
import { publicBaseUrl } from "@/lib/config";
import type { ApkKind } from "@/lib/apk";
import { DownloadClient } from "./DownloadClient";

export const dynamic = "force-dynamic";

async function latestFor(kind: ApkKind) {
  return (
    (await prisma.apkRelease.findFirst({ where: { appKind: kind, isLatest: true } })) ||
    (await prisma.apkRelease.findFirst({
      where: { appKind: kind },
      orderBy: { versionCode: "desc" },
    }))
  );
}

function toInfo(
  row: Awaited<ReturnType<typeof latestFor>>,
  base: string
) {
  if (!row) return null;
  return {
    versionName: row.versionName,
    versionCode: row.versionCode,
    notes: row.notes,
    downloadUrl: `${base}/api/apk/${row.id}/download`,
    sizeBytes: row.sizeBytes,
  };
}

export default async function PublicDownloadPage() {
  const [player, t982, manager] = await Promise.all([
    latestFor("player"),
    latestFor("t982"),
    latestFor("manager"),
  ]);
  const base = publicBaseUrl();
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
      <div className="panel fade-up" style={{ width: "min(560px, 100%)", padding: "1.75rem" }}>
        <DownloadClient
          pageUrl={pageUrl}
          player={toInfo(player, base)}
          t982={toInfo(t982, base)}
          manager={toInfo(manager, base)}
        />
      </div>
    </main>
  );
}
