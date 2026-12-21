import { DurableObject } from "cloudflare:workers";

export default {
  fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/health") return new Response("ok");
    if (url.pathname !== "/signal") return env.ASSETS.fetch(request);
    const id = url.searchParams.get("id");
    const side = url.searchParams.get("side");
    if (!/^(phone-[A-Z2-9]{10}|game-[A-Z0-9]{4,12})$/.test(id || "") ||
        !["0", "1"].includes(side)) return new Response("Invalid room", { status: 400 });
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket")
      return new Response("WebSocket required", { status: 426 });
    const origin = request.headers.get("Origin");
    if (origin && origin !== url.origin && origin !== "https://rallyshift.vercel.app")
      return new Response("Unexpected origin", { status: 403 });
    return env.ROOMS.getByName(id).fetch(request);
  },
};

export class Pair extends DurableObject {
  socket(side) {
    return this.ctx.getWebSockets(side).find(ws => ws.readyState === 1);
  }

  fetch(request) {
    const side = new URL(request.url).searchParams.get("side");
    const peer = this.socket(side === "0" ? "1" : "0");
    const [client, server] = Object.values(new WebSocketPair());
    for (const old of this.ctx.getWebSockets(side)) {
      old.serializeAttachment(null);
      old.close(4001, "Paired elsewhere");
    }
    this.ctx.acceptWebSocket(server, [side]);
    server.serializeAttachment(side);
    if (peer) {
      server.send("@join");
      peer.send("@join");
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(ws, data) {
    const side = ws.deserializeAttachment();
    if (side == null) return;
    if ((typeof data === "string" ? data.length : data.byteLength) > 65536)
      return ws.close(1009, "Message too large");
    if (data === "@join" || data === "@left") return;
    this.socket(side === "0" ? "1" : "0")?.send(data);
  }

  webSocketClose(ws) {
    const side = ws.deserializeAttachment();
    if (side != null && !this.socket(side))
      this.socket(side === "0" ? "1" : "0")?.send("@left");
  }

  webSocketError(ws) {
    ws.close(1011, "Relay error");
    this.webSocketClose(ws);
  }
}
