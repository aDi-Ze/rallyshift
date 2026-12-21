import { lazy, Suspense, useState, useEffect } from "react";
import {
  Globe,
  Bot,
  ChevronRight,
  Settings,
  CircleHelp,
  Maximize,
  Minimize,
  Volume2,
  VolumeX,
  Smartphone,
  X,
  Copy,
  Check,
  MousePointer2,
  Play,
  RotateCcw,
  ArrowUp,
} from "lucide-react";
import { connect } from "../shared/link";
import { Motion } from "../shared/motion";
import { Game } from "../client/game";
import { sound } from "../client/audio";
import { QR } from "../client/QR";
import { mirror, sync } from "../client/online";
import { Match, type Options, type Session } from "../client/Match";
const Phone = lazy(() =>
  import("../controller/Phone").then((m) => ({ default: m.Phone })),
);
const roomPath = location.pathname
  .match(/^\/r\/([a-z0-9]{4,12})/i)?.[1]
  .toUpperCase();
const random = () =>
  Array.from(
    crypto.getRandomValues(new Uint8Array(5)),
    (n) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[n % 32],
  ).join("");
const id = "phone-" + (sessionStorage.pair ||= random() + random());
export default function App() {
  return /^\/controller\/?$/.test(location.pathname) ? (
    <Suspense>
      <Phone connect={connect} />
    </Suspense>
  ) : (
    <Desktop />
  );
}
function Desktop() {
  const [s] = useState<Session>(() => ({
      g: new Game(),
      active: false,
      paused: false,
      remotePause: false,
      peer: false,
      connected: false,
      stroke: 0,
    })),
    [room, setRoom] = useState(roomPath || ""),
    [guest, join] = useState(!!roomPath),
    [panel, show] = useState(roomPath ? "Room" : ""),
    [mode, choose] = useState(roomPath ? "Online" : "AI"),
    [code, enter] = useState(""),
    [phone, pair] = useState(false),
    [transport, signal] = useState("Connecting"),
    [peer, net] = useState("Waiting"),
    [ready, setReady] = useState(false),
    [other, their] = useState(false),
    [copied, copy] = useState(false),
    [hz, rate] = useState(0),
    [muted, mute] = useState(false),
    [full, fs] = useState(false),
    [opts, options] = useState<Options>(
      () =>
        JSON.parse(localStorage.rallyOptions || "null") || {
          theme: "Realistic",
          quality: "Medium",
          best: 3,
          debug: false,
        },
    );
  const link = location.origin + "/r/" + room;
  useEffect(() => {
    function resize() {
      fs(!!document.fullscreenElement);
    }
    function click() {
      sound.play("click");
    }
    function esc(e: KeyboardEvent) {
      if (e.key == "Escape" && !s.active) close();
    }
    document.addEventListener("fullscreenchange", resize);
    document.addEventListener("click", click);
    document.addEventListener("keydown", esc);
    const m = new Motion();
    let stamp = 0;
    s.phone = connect(
      id,
      true,
      (msg) => {
        signal(msg);
        if (!msg.includes("ms")) s.connected = false;
      },
      (d) => {
        if (!(d instanceof ArrayBuffer) || d.byteLength !== 36 || !new Float32Array(d).every(Number.isFinite)) return;
        stamp = performance.now();
        if (!s.connected) {
          s.connected = true;
          pair(true);
        }
        if (m.apply(d, s.g.pads[0])) {
          s.stroke++;
          if (s.active) sound.play("swing");
        }
      },
    );
    const timer = setInterval(() => {
      if (performance.now() - stamp > 2200) s.connected = false;
      rate(m.rate);
      if (!s.active && !s.connected) pair(false);
    }, 500);
    return () => {
      clearInterval(timer);
      s.phone?.close();
      document.removeEventListener("fullscreenchange", resize);
      document.removeEventListener("click", click);
      document.removeEventListener("keydown", esc);
    };
  }, [s]);
  function close() {
    show("");
    setRoom("");
    join(false);
    setReady(false);
    their(false);
    enter("");
    if (location.pathname != "/") history.replaceState({}, "", "/");
  }
  function start(type: string, best = opts.best) {
    s.g = new Game(type, best, (n, i) => s.fx?.(n, i));
    s.paused = s.remotePause = false;
    show("Match");
  }
  useEffect(() => {
    if (!room) return;
    let stroke = -1;
    s.peer = false;
    net("Connecting");
    s.pc = connect(
      "game-" + room,
      !guest,
      (msg) => {
        net(msg);
        s.peer = msg.includes("ms");
        if (!s.peer) their(false);
      },
      (d) => {
        if (typeof d != "string") return;
        try {
          const a = JSON.parse(d);
          if (a.leave) {
            close();
            return;
          }
          if (a.ready !== undefined) {
            their(!!a.ready);
            if (guest && a.best)
              options((o) => (o.best == a.best ? o : { ...o, best: a.best }));
          }
          if (guest && a.start && !s.active) {
            options((o) => ({ ...o, best: a.best }));
            start("Online", a.best);
          }
          if (!s.active) return;
          if (a.playing) s.remotePause = !!a.paused;
          if (guest && a.world) sync(s.g, a.world);
          if (guest && a.sound) s.fx?.(a.sound, a.i);
          if (!guest && a.pad) {
            const old = s.g.pads[1];
            s.g.pads[1] = mirror(a.pad);
            if (stroke == a.stroke) {
              s.g.pads[1].power = old.power;
              s.g.pads[1].reach = old.reach;
            }
            stroke = a.stroke;
          }
        } catch {
          return;
        }
      },
    );
    return () => s.pc?.close();
  }, [room, guest, s]);
  useEffect(() => {
    if (!room) return;
    const tick = () => {
      if (!s.active) s.pc?.send(JSON.stringify({ ready, best: opts.best }));
      else if (!guest)
        s.pc?.send(JSON.stringify({ start: true, best: s.g.best }));
    };
    tick();
    const timer = setInterval(tick, 400);
    return () => clearInterval(timer);
  }, [room, ready, guest, s, panel, opts.best]);
  function lobby(r: string, isGuest: boolean) {
    choose("Online");
    setRoom(r);
    join(isGuest);
    show("Room");
  }
  function setting<K extends keyof Options>(k: K, v: Options[K]) {
    const o = { ...opts, [k]: v };
    options(o);
    localStorage.rallyOptions = JSON.stringify(o);
  }
  if (panel == "Match")
    return (
      <Match
        {...{ s, id, opts, guest, hz, phone }}
        status={room ? peer : phone ? transport : "Local"}
        exit={() => {
          s.pc?.send('{"leave":true}');
          close();
        }}
      />
    );
  return (
    <main className="home">
      <header>
        <div className="brand">
          <svg viewBox="0 0 65 40" fill="currentColor">
            <path d="M11 6H38L29 13H4ZM6 17H27L25 24H0ZM14 28H29L35 35H9Z" />
            <circle cx="46" cy="20" r="17" />
          </svg>
          RALLY<i>XR</i>
        </div>
        <nav>
          <button
            className={"connect " + (phone ? "paired" : "")}
            onClick={() => show("Connect Phone")}
          >
            <Smartphone size={18} />
            {phone ? "Paddle Connected" : "Connect Phone"}
          </button>
          <button
            aria-label={muted ? "Unmute" : "Mute"}
            onClick={() => {
              sound.enabled = muted;
              mute(!muted);
            }}
          >
            {muted ? <VolumeX /> : <Volume2 />}
          </button>
          <button
            aria-label="Fullscreen"
            onClick={() =>
              document.fullscreenElement
                ? document.exitFullscreen()
                : document.documentElement.requestFullscreen?.()
            }
          >
            {full ? <Minimize /> : <Maximize />}
          </button>
        </nav>
      </header>
      <article>
        <h1>
          TABLE
          <br />
          <span>TENNIS</span>
        </h1>
        <p className="tag">Your phone is the paddle.</p>
        <div className="menu">
          <button className="primary" onClick={() => show("Play Online")}>
            <Globe />
            Play Online
            <ChevronRight />
          </button>
          <button
            onClick={() => {
              choose("AI");
              show("Practice");
            }}
          >
            <Bot />
            Practice vs AI
            <ChevronRight />
          </button>
          <div>
            <button onClick={() => show("Settings")}>
              <Settings />
              Settings
            </button>
            <button onClick={() => show("How to Play")}>
              <CircleHelp />
              How to Play
            </button>
          </div>
        </div>
      </article>
      <footer className="credits">
        <span>Created by <a href="https://github.com/Huzaifa23-cop" target="_blank" rel="noreferrer">aDi_Ez</a></span>
        <a href="https://github.com/Huzaifa23-cop/rallyshift" target="_blank" rel="noreferrer">GitHub ↗</a>
        <a href="https://github.com/Huzaifa23-cop/rallyshift/issues/new" target="_blank" rel="noreferrer">Report issue ↗</a>
      </footer>
      {panel && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) close();
          }}
        >
          <section>
            <button className="close" aria-label="Close" onClick={close}>
              <X />
            </button>
            <h2>{panel == "Room" ? "Match Lobby" : panel}</h2>
            {panel == "Play Online" && (
              <>
                <p>Create a private room and invite another player.</p>
                <button
                  className="primary"
                  onClick={() => lobby(random(), false)}
                >
                  <Globe />
                  Create Room
                </button>
                <label>Join with a room code</label>
                <div className="row">
                  <input
                    placeholder="Room code"
                    maxLength={12}
                    value={code}
                    onChange={(e) =>
                      enter(
                        e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""),
                      )
                    }
                  />
                  <button
                    disabled={code.length < 4}
                    onClick={() => lobby(code, true)}
                  >
                    Join
                  </button>
                </div>
              </>
            )}
            {panel == "Room" && (
              <>
                <button
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(link);
                      copy(true);
                      setTimeout(() => copy(false), 1800);
                    } catch {
                      prompt("Copy room link", link);
                    }
                  }}
                >
                  {room} {copied ? <Check /> : <Copy size={16} />}{" "}
                  {copied ? "Copied" : "Copy link"}
                </button>
                <p className="url">{link}</p>
                <small>
                  {peer == "Server unavailable"
                    ? "Signaling server unavailable"
                    : `PC connected · ${s.peer ? "Opponent joined" : peer}`}{" "}
                  {other ? " · Rival ready" : ""}
                </small>
              </>
            )}
            {panel == "Practice" && (
              <div className="row">
                {["AI", "Machine"].map((m) => (
                  <button
                    key={m}
                    className={mode == m ? "chosen" : ""}
                    onClick={() => choose(m)}
                  >
                    {m == "AI" ? "Vs AI" : "Ball machine"}
                  </button>
                ))}
              </div>
            )}
            {["Room", "Practice", "Connect Phone"].includes(panel) && (
              <>
                {!phone ? (
                  <>
                    <QR id={id} />
                    <p>Scan with your phone, enable motion, then calibrate.</p>
                    {!isSecureContext ? (
                      <small>HTTPS required for motion</small>
                    ) : transport == "Server unavailable" ? (
                      <small>Reconnecting to the pairing server…</small>
                    ) : transport.includes("ms") ? (
                      <small>Phone linked · Waiting for calibration</small>
                    ) : null}
                  </>
                ) : (
                  <p className="connected">
                    ✓ Paddle connected · {transport} · {hz} Hz
                  </p>
                )}
                {panel == "Connect Phone" ? (
                  <button className="primary" onClick={close}>
                    Done
                  </button>
                ) : panel == "Practice" ? (
                  <button className="primary" onClick={() => start(mode)}>
                    {phone ? <Play /> : <MousePointer2 />}
                    {phone ? "Start Practice" : "Play with Mouse"}
                  </button>
                ) : (
                  <>
                    <p>
                      {phone ? "Motion controls" : "Mouse controls"} · Best of{" "}
                      {opts.best}
                    </p>
                    <button
                      className="primary"
                      disabled={!s.peer}
                      onClick={() => {
                        if (!guest && other) {
                          start("Online");
                          return;
                        }
                        setReady(!ready);
                      }}
                    >
                      {!guest && other
                        ? "Start Match"
                        : ready
                          ? "Ready ✓"
                          : "Ready"}
                    </button>
                  </>
                )}
              </>
            )}
            {panel == "Settings" && (
              <>
                {(["theme", "quality", "best", "debug"] as const).map((k) => (
                  <div key={k}>
                    <label>
                      {
                        {
                          theme: "Table theme",
                          quality: "Graphics quality",
                          best: "Best of",
                          debug: "FPS counter",
                        }[k]
                      }
                    </label>
                    <div className="row">
                      {{
                        theme: ["Realistic", "Neon"],
                        quality: ["Low", "Medium", "High"],
                        best: [3, 5],
                        debug: [false, true],
                      }[k].map((v) => (
                        <button
                          key={String(v)}
                          className={opts[k] === v ? "chosen" : ""}
                          onClick={() => setting(k, v)}
                        >
                          {typeof v == "boolean" ? (v ? "On" : "Off") : v}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </>
            )}
            {panel == "How to Play" && (
              <>
                <p>
                  <Smartphone /> Scan the pairing QR. Enable motion, point the
                  top of the phone toward the screen and calibrate face up.
                </p>
                <p>
                  <RotateCcw /> Rotate left or right to slide. Tilt up to lift
                  the paddle.
                </p>
                <p>
                  <ArrowUp /> Hold firmly. Make a short upward stroke to serve
                  or return after one bounce. Keep the phone in your hand.
                </p>
                <p>
                  <MousePointer2 /> Or move the mouse to aim and click or press
                  Space to swing. Esc pauses.
                </p>
                <small>
                  First to 11 · Win by two · Serve changes every two points,
                  every point at deuce.
                </small>
              </>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
