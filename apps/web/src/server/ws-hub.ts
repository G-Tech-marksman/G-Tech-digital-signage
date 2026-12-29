import type { Server as HttpServer } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { prisma } from "../lib/prisma";
import { playerBaseUrl } from "../lib/config";

type ClientKind = "screen" | "dashboard";

interface ClientMeta {
  kind: ClientKind;
  screenId?: string;
  deviceToken?: string;
}

type HubState = {
  clients: WeakMap<WebSocket, ClientMeta>;
  screensById: Map<string, Set<WebSocket>>;
  dashboards: Set<WebSocket>;
  stoppedScreens: Set<string>;
  attached: boolean;
};

const globalForHub = globalThis as unknown as { __signageHub?: HubState };

function hub(): HubState {
  if (!globalForHub.__signageHub) {
    globalForHub.__signageHub = {
      clients: new WeakMap(),
      screensById: new Map(),
      dashboards: new Set(),
      stoppedScreens: new Set(),
      attached: false,
    };
  }
  return globalForHub.__signageHub;
}

function send(ws: WebSocket, payload: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastDashboards(payload: unknown) {
  for (const ws of hub().dashboards) send(ws, payload);
}

export async function buildPlaylistPayload(screenId: string) {
  const screen = await prisma.screen.findUnique({
    where: { id: screenId },
    include: {
      currentPlaylist: {
        include: {
          items: {
            orderBy: { position: "asc" },
            include: { media: true },
          },
        },
      },
    },
  });

  if (!screen) return null;

  const base = playerBaseUrl();
  const items =
    screen.currentPlaylist?.items.map((item) => ({
      id: item.id,
      mediaId: item.mediaId,
      type: item.media.type,
      mime: item.media.mime,
      durationMs: item.durationMs,
      url: `${base}/api/device/media/${item.mediaId}?token=${encodeURIComponent(screen.deviceToken || "")}`,
      path: `/api/device/media/${item.mediaId}?token=${encodeURIComponent(screen.deviceToken || "")}`,
      filename: item.media.filename,
    })) ?? [];

  const orientation =
    String((screen as { orientation?: string }).orientation || "horizontal").toLowerCase() ===
    "vertical"
      ? "vertical"
      : "horizontal";

  return {
    type: "playlist" as const,
    screenId: screen.id,
    revision: screen.playlistRevision,
    playlistId: screen.currentPlaylistId,
    playlistName: screen.currentPlaylist?.name ?? null,
    orientation,
    items,
  };
}

export async function pushPlaylistToScreen(screenId: string) {
  const payload = await buildPlaylistPayload(screenId);
  if (!payload) return;

  hub().stoppedScreens.delete(screenId);

  const sockets = hub().screensById.get(screenId);
  const connected = sockets?.size ?? 0;
  if (sockets) {
    for (const ws of sockets) send(ws, payload);
  }
  console.log(
    `[ws] push playlist screen=${screenId} revision=${payload.revision} items=${payload.items.length} connected=${connected}`
  );

  broadcastDashboards({
    type: "screen_update",
    screenId,
    revision: payload.revision,
    stopped: false,
  });
}

/** Blank the player immediately without unassigning the playlist. */
export function stopPlaybackOnScreen(screenId: string) {
  hub().stoppedScreens.add(screenId);
  const sockets = hub().screensById.get(screenId);
  if (sockets) {
    for (const ws of sockets) {
      send(ws, { type: "stop", screenId });
    }
  }
  broadcastDashboards({
    type: "screen_update",
    screenId,
    stopped: true,
  });
}

export function notifyScreenStatus(screenId: string, status: string, lastSeenAt: Date | null) {
  broadcastDashboards({
    type: "screen_status",
    screenId,
    status,
    lastSeenAt,
  });
}

async function markOnline(screenId: string) {
  const screen = await prisma.screen.update({
    where: { id: screenId },
    data: { status: "online", lastSeenAt: new Date() },
  });
  notifyScreenStatus(screen.id, screen.status, screen.lastSeenAt);
}

async function markOffline(screenId: string) {
  const stillConnected = hub().screensById.get(screenId);
  if (stillConnected && stillConnected.size > 0) return;
  const screen = await prisma.screen.update({
    where: { id: screenId },
    data: { status: "offline", lastSeenAt: new Date() },
  });
  notifyScreenStatus(screen.id, screen.status, screen.lastSeenAt);
}

export function attachWebSocketHub(server: HttpServer) {
  const state = hub();
  if (state.attached) return;
  state.attached = true;

  const wss = new WebSocketServer({ server, path: "/ws" });

  wss.on("connection", (ws) => {
    state.clients.set(ws, { kind: "dashboard" });

    ws.on("message", async (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }

      const type = msg.type;
      if (type === "dashboard_hello") {
        state.clients.set(ws, { kind: "dashboard" });
        state.dashboards.add(ws);
        send(ws, { type: "dashboard_ack" });
        return;
      }

      if (type === "screen_hello") {
        const deviceToken = String(msg.deviceToken || "");
        if (!deviceToken) {
          send(ws, { type: "error", error: "deviceToken required" });
          return;
        }
        const screen = await prisma.screen.findUnique({ where: { deviceToken } });
        if (!screen) {
          send(ws, { type: "error", error: "unknown device" });
          ws.close();
          return;
        }

        const set = state.screensById.get(screen.id) ?? new Set<WebSocket>();
        set.add(ws);
        state.screensById.set(screen.id, set);
        state.clients.set(ws, { kind: "screen", screenId: screen.id, deviceToken });
        await markOnline(screen.id);
        send(ws, { type: "screen_ack", screenId: screen.id, name: screen.name });
        if (state.stoppedScreens.has(screen.id)) {
          send(ws, { type: "stop", screenId: screen.id });
        } else {
          const playlist = await buildPlaylistPayload(screen.id);
          if (playlist) send(ws, playlist);
        }
        return;
      }

      if (type === "heartbeat") {
        const meta = state.clients.get(ws);
        if (meta?.kind === "screen" && meta.screenId) {
          await prisma.screen.update({
            where: { id: meta.screenId },
            data: { lastSeenAt: new Date(), status: "online" },
          });
          send(ws, { type: "heartbeat_ack", at: new Date().toISOString() });
        }
        return;
      }
    });

    ws.on("close", async () => {
      const meta = state.clients.get(ws);
      state.dashboards.delete(ws);
      if (meta?.kind === "screen" && meta.screenId) {
        const set = state.screensById.get(meta.screenId);
        set?.delete(ws);
        if (set && set.size === 0) state.screensById.delete(meta.screenId);
        await markOffline(meta.screenId);
      }
      state.clients.delete(ws);
    });
  });

  setInterval(async () => {
    const cutoff = new Date(Date.now() - 45_000);
    const stale = await prisma.screen.findMany({
      where: {
        status: "online",
        OR: [{ lastSeenAt: null }, { lastSeenAt: { lt: cutoff } }],
      },
    });
    for (const screen of stale) {
      if (state.screensById.has(screen.id)) continue;
      await prisma.screen.update({
        where: { id: screen.id },
        data: { status: "offline" },
      });
      notifyScreenStatus(screen.id, "offline", screen.lastSeenAt);
    }
  }, 20_000);
}
