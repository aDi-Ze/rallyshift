import { WebSocketServer } from "ws";
import { createServer } from "node:http";
import { createServer as tls } from "node:https";
import { readFileSync, existsSync, createReadStream } from "node:fs";
import { networkInterfaces } from "node:os";
import { execFileSync } from "node:child_process";
const dev = process.argv.includes("--dev"),
  secure = dev || process.env.CERT;
const ips = Object.values(networkInterfaces())
  .flat()
  .filter((x) => x.family === "IPv4" && !x.internal)
  .map((x) => x.address);
if (dev)
  execFileSync(
    "mkcert",
    [
      "-cert-file",
      "server/cert.pem",
      "-key-file",
      "server/key.pem",
      "localhost",
      "127.0.0.1",
      ...ips,
    ],
    { stdio: "inherit" },
  );
const vite = dev
  ? await (
      await import("vite")
    ).createServer({ server: { middlewareMode: true, hmr: false } })
  : null;
function serve(req, res) {
  if (vite) return vite.middlewares(req, res);
  const path = new URL(req.url, "http://localhost").pathname;
  const file = path === "/arena.jpg" ? "dist/arena.jpg" : "dist/index.html";
  if (!existsSync(file)) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.setHeader(
    "Content-Type",
    file.endsWith(".jpg") ? "image/jpeg" : "text/html",
  );
  createReadStream(file).pipe(res);
}
const server = secure
  ? tls(
      {
        cert: readFileSync(process.env.CERT || "server/cert.pem"),
        key: readFileSync(process.env.KEY || "server/key.pem"),
      },
      serve,
    )
  : createServer(serve);
const wss = new WebSocketServer({ server, path: "/signal", maxPayload: 65536 }),
  rooms = new Map();
wss.on("connection", (ws, req) => {
  const params = new URL(req.url, "http://local").searchParams,
    id = params.get("id"),
    side = Number(params.get("side"));
  if (!/^[a-z0-9-]{4,64}$/i.test(id || "") || ![0, 1].includes(side))
    return ws.close(1008);
  const pair = rooms.get(id) || [null, null];
  rooms.set(id, pair);
  pair[side]?.close(4001);
  pair[side] = ws;
  const peer = () => pair[1 - side];
  if (peer()) {
    ws.send("@join");
    peer().send("@join");
  }
  ws.on("message", (data, binary) => {
    if (
      pair[side] == ws &&
      peer()?.readyState === 1 &&
      peer().bufferedAmount < 256000
    )
      peer().send(data, { binary });
  });
  ws.on("close", () => {
    if (pair[side] != ws) return;
    pair[side] = null;
    if (peer()) peer().send("@left");
    else rooms.delete(id);
  });
  ws.alive = true;
  ws.on("pong", () => (ws.alive = true));
});
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.alive) ws.terminate();
    else {
      ws.alive = false;
      ws.ping();
    }
  }
}, 10000).unref();
const port = Number(process.env.PORT || 5173);
server.listen(port, "0.0.0.0", () =>
  console.log(
    ips.map((ip) => `${secure ? "https" : "http"}://${ip}:${port}`).join("\n"),
  ),
);
