/**
 * LAN / API smoke test against a running Signcast server.
 * Usage: node scripts/e2e-smoke.mjs [baseUrl]
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const base = (process.argv[2] || "http://127.0.0.1:3000").replace(/\/$/, "");
const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function req(pathname, opts = {}) {
  const res = await fetch(`${base}${pathname}`, {
    ...opts,
    headers: {
      ...(opts.body && !(opts.body instanceof FormData)
        ? { "Content-Type": "application/json" }
        : {}),
      ...(opts.headers || {}),
    },
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    // ignore
  }
  if (!res.ok) {
    throw new Error(`${opts.method || "GET"} ${pathname} -> ${res.status} ${text}`);
  }
  return { res, json, text, cookies: res.headers.getSetCookie?.() || [] };
}

function cookieHeader(setCookies) {
  return setCookies.map((c) => c.split(";")[0]).join("; ");
}

async function main() {
  console.log(`Smoke testing ${base}`);

  const login = await req("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({
      email: process.env.ADMIN_EMAIL || "admin@signage.local",
      password: process.env.ADMIN_PASSWORD || "admin123",
    }),
  });
  const cookie = cookieHeader(login.cookies);
  if (!cookie) throw new Error("No session cookie from login");
  console.log("OK login");

  const screen = await req("/api/screens", {
    method: "POST",
    headers: { Cookie: cookie },
    body: JSON.stringify({ name: "E2E Screen" }),
  });
  const pairingCode = screen.json.pairingCode;
  console.log("OK create screen", pairingCode);

  const pair = await req("/api/device/pair", {
    method: "POST",
    body: JSON.stringify({ code: pairingCode, deviceName: "Smoke Device" }),
  });
  const deviceToken = pair.json.deviceToken;
  console.log("OK pair device");

  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64"
  );
  const tmp = path.join(__dirname, "smoke.png");
  fs.writeFileSync(tmp, png);
  const fd = new FormData();
  fd.append("file", new Blob([png], { type: "image/png" }), "smoke.png");
  fd.append("durationMs", "3000");
  const media = await req("/api/media", {
    method: "POST",
    headers: { Cookie: cookie },
    body: fd,
  });
  fs.unlinkSync(tmp);
  console.log("OK upload image", media.json.id);

  const playlist = await req("/api/playlists", {
    method: "POST",
    headers: { Cookie: cookie },
    body: JSON.stringify({
      name: "E2E Playlist",
      items: [{ mediaId: media.json.id, durationMs: 3000 }],
    }),
  });
  console.log("OK create playlist", playlist.json.id);

  await req(`/api/screens/${screen.json.id}/assign`, {
    method: "POST",
    headers: { Cookie: cookie },
    body: JSON.stringify({ playlistId: playlist.json.id, push: true }),
  });
  console.log("OK assign + push");

  const devicePlaylist = await req(`/api/device/playlist?token=${encodeURIComponent(deviceToken)}`);
  if (!devicePlaylist.json?.items?.length) throw new Error("Device playlist empty");
  console.log("OK device playlist items", devicePlaylist.json.items.length);

  const fileUrl = devicePlaylist.json.items[0].url.replace(base, "");
  const fileRes = await fetch(devicePlaylist.json.items[0].url);
  if (!fileRes.ok) throw new Error(`Media download failed ${fileRes.status}`);
  const bytes = Buffer.from(await fileRes.arrayBuffer());
  if (bytes.length < 10) throw new Error("Media file too small");
  console.log("OK media download", bytes.length, "bytes", fileUrl);

  console.log("\nE2E smoke passed.");
}

main().catch((err) => {
  console.error("\nE2E smoke FAILED:", err.message);
  process.exit(1);
});
