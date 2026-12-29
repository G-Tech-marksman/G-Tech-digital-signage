import { prisma } from "@/lib/prisma";
import { publicBaseUrl } from "@/lib/config";
import { DownloadClient } from "./DownloadClient";

export const dynamic = "force-dynamic";

async function latestFor(kind: "player" | "manager") {
  return (
    (await prisma.apkRelease.findFirst({ where: { appKind: kind, isLatest: true } })) ||
    (await prisma.apkRelease.findFirst({
      where: { appKind: kind },
      orderBy: { versionCode: "desc" },
    }))
  );
}

export default async function PublicDownloadPage() {
  const [player, manager] = await Promise.all([latestFor("player"), latestFor("manager")]);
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
          player={
            player
              ? {
                  versionName: player.versionName,
                  versionCode: player.versionCode,
                  notes: player.notes,
                  downloadUrl: `${base}/api/apk/${player.id}/download`,
                  sizeBytes: player.sizeBytes,
                }
              : null
          }
          manager={
            manager
              ? {
                  versionName: manager.versionName,
                  versionCode: manager.versionCode,
                  notes: manager.notes,
                  downloadUrl: `${base}/api/apk/${manager.id}/download`,
                  sizeBytes: manager.sizeBytes,
                }
              : null
          }
        />
      </div>
    </main>
  );
}
