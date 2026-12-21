import type { Connect } from "../controller/Phone";
export const connect: Connect = (id, first, state, receive) => {
  let ws: WebSocket,
    rtc: RTCPeerConnection | undefined,
    dc: RTCDataChannel | undefined,
    closed = false,
    joined = false,
    ping = 0;
  function relay(d: string | ArrayBuffer) {
    if (ws.readyState == 1 && ws.bufferedAmount < 128000) ws.send(d);
  }
  function send(d: string | ArrayBuffer) {
    if (!joined) return;
    if (dc?.readyState == "open") {
      if (dc.bufferedAmount < 64000) dc.send(d as string);
    } else relay(d);
  }
  function report() {
    if (joined)
      state(
        (dc?.readyState == "open" ? "WebRTC" : "WS relay") +
          " · " +
          ping +
          " ms",
      );
  }
  function clear() {
    joined = false;
    if (dc) dc.onmessage = dc.onclose = dc.onopen = null;
    dc?.close();
    rtc?.close();
    rtc = dc = undefined;
  }
  function attach(ch: RTCDataChannel) {
    dc = ch;
    ch.binaryType = "arraybuffer";
    ch.onopen = report;
    ch.onclose = report;
    ch.onmessage = (e) => void handle(e.data);
  }
  async function handle(d: string | ArrayBuffer) {
    if (d instanceof ArrayBuffer) return receive(d);
    if (d == "@left") {
      clear();
      state("Disconnected");
      return;
    }
    if (d.startsWith("@ping")) return send("@pong" + d.slice(5));
    if (d.startsWith("@pong")) {
      ping = Math.round(performance.now() - Number(d.slice(5)));
      report();
      return;
    }
    try {
      if (d == "@join") {
        clear();
        joined = true;
        report();
        const pc = (rtc = new RTCPeerConnection({
          iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
        }));
        pc.onicecandidate = (e) => {
          if (rtc === pc && e.candidate) relay("@ice" + JSON.stringify(e.candidate));
        };
        pc.ondatachannel = (e) => { if (rtc === pc) attach(e.channel); };
        pc.onconnectionstatechange = () => {
          if (rtc === pc && ["failed", "disconnected"].includes(pc.connectionState)) {
            dc?.close();
            report();
          }
        };
        if (first) {
          attach(
            pc.createDataChannel("rally", {
              ordered: false,
              maxRetransmits: 0,
            }),
          );
          await pc.setLocalDescription(await pc.createOffer());
          relay("@sdp" + JSON.stringify(pc.localDescription));
        }
        return;
      }
      if (d.startsWith("@sdp") && rtc) {
        await rtc.setRemoteDescription(JSON.parse(d.slice(4)));
        if (!first) {
          await rtc.setLocalDescription(await rtc.createAnswer());
          relay("@sdp" + JSON.stringify(rtc.localDescription));
        }
        return;
      }
      if (d.startsWith("@ice") && rtc) {
        await rtc.addIceCandidate(JSON.parse(d.slice(4)));
        return;
      }
      if (!d.startsWith("@")) receive(d);
    } catch {
      report();
    }
  }
  function open() {
    if (closed) return;
    const endpoint = location.hostname === "rallyshift.vercel.app"
      ? "wss://rallyshift.izzadiz07.workers.dev/signal"
      : "/signal";
    const url = new URL(import.meta.env.VITE_SIGNAL || endpoint, location.href);
    url.protocol = ["https:", "wss:"].includes(url.protocol) ? "wss:" : "ws:";
    url.searchParams.set("id", id);
    url.searchParams.set("side", first ? "0" : "1");
    ws = new WebSocket(url);
    ws.binaryType = "arraybuffer";
    ws.onopen = () => state("Waiting");
    ws.onmessage = (e) => { if (!closed) void handle(e.data); };
    ws.onclose = (e) => {
      clear();
      if (closed) return;
      if (e.code === 4001) {
        state("Paired elsewhere");
        return;
      }
      state("Server unavailable");
      setTimeout(open, 1800);
    };
  }
  open();
  const timer = setInterval(() => send("@ping" + performance.now()), 1400);
  return {
    send,
    close() {
      closed = true;
      clear();
      clearInterval(timer);
      ws.close();
    },
  };
};
