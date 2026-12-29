import { createServer } from "http";
import { parse } from "url";
import next from "next";
import fs from "fs";
import { apkRoot, mediaRoot } from "./src/lib/config";
import { attachWebSocketHub } from "./src/server/ws-hub";

const dev = process.env.NODE_ENV !== "production";
const hostname = process.env.HOSTNAME || "0.0.0.0";
const port = parseInt(process.env.PORT || "3000", 10);

fs.mkdirSync(mediaRoot(), { recursive: true });
fs.mkdirSync(apkRoot(), { recursive: true });

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  const server = createServer((req, res) => {
    const parsedUrl = parse(req.url!, true);
    handle(req, res, parsedUrl);
  });

  attachWebSocketHub(server);

  server.listen(port, hostname, () => {
    console.log(`> Signage ready on http://${hostname}:${port}`);
  });
});
