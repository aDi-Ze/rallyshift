import { useEffect, useRef, useState } from "react";
import { Pause, Play, Wifi } from "lucide-react";
import { court } from "./view";
import { Game, step } from "./game";
import { Replay } from "./replay";
import { sound } from "./audio";
import { snapshot } from "./online";
import { QR } from "./QR";
import type { Wire } from "../controller/Phone";
export type Session = {
  phone?: Wire;
  pc?: Wire;
  g: Game;
  paused: boolean;
  fx?: (name: string, i: number) => void;
  active: boolean;
  peer: boolean;
  remotePause: boolean;
  stroke: number;
  connected: boolean;
  preview?: boolean;
};
export type Options = {
  theme: string;
  quality: string;
  best: number;
  debug: boolean;
};
export function Match({
  s,
  id,
  opts,
  guest,
  exit,
  status,
  hz,
  phone,
}: {
  s: Session;
  id: string;
  opts: Options;
  guest: boolean;
  exit: () => void;
  status: string;
  hz: number;
  phone: boolean;
}) {
  const el = useRef<HTMLDivElement>(null),
    [pause, setPause] = useState(false),
    [, update] = useState(0),
    [fps, rate] = useState(0),
    [end, finish] = useState(false),
    [failed, fail] = useState(false);
  const g = s.g,
    online = g.mode == "Online",
    waiting = (online && (!s.peer || s.remotePause)) || (phone && !s.connected);
  s.paused = pause || (phone && !s.connected);
  useEffect(() => {
    let v: ReturnType<typeof court>;
    try {
      v = court(el.current!, opts.theme == "Neon", opts.quality);
    } catch {
      fail(true);
      return;
    }
    const replay = new Replay();
    let frame = 0,
      then = performance.now(),
      time = then,
      count = 0,
      acc = 0,
      send = 0,
      hud = 0,
      ended = false;
    const p = g.pads[0];
    s.active = true;
    s.fx = (name, i) => {
      v.fx(name);
      sound.play(name, g.pos.x, g.pos.z, g.vel.length() || 4);
      if (i === 0) s.phone?.send(name);
      if (online && !guest)
        s.pc?.send(JSON.stringify({ sound: name, i: 1 - i }));
    };
    function move(e: PointerEvent) {
      if (s.connected || s.paused) return;
      p.x = Math.max(
        -0.84,
        Math.min(0.84, (e.clientX / innerWidth - 0.5) * 1.9),
      );
      p.y = Math.min(0.41, 0.12 + (1 - e.clientY / innerHeight) * 0.28);
      p.tilt = p.x * 0.55;
      p.pitch = p.y - 0.21;
    }
    function stroke() {
      if (!s.connected && !s.paused) {
        p.power = 0.76;
        p.reach = 0.075;
        s.stroke++;
        sound.play("swing");
      }
    }
    function key(e: KeyboardEvent) {
      if (e.code == "Escape") setPause((x) => !x);
      if (e.code == "Space") {
        e.preventDefault();
        stroke();
      }
    }
    const area = el.current!;
    area.onpointermove = move;
    area.onpointerdown = (e) => {
      move(e);
      stroke();
    };
    window.addEventListener("keydown", key);
    function loop(now: number) {
      const dt = Math.min(0.06, (now - then) / 1000);
      then = now;
      frame = requestAnimationFrame(loop);
      count++;
      if (now - time > 1000) {
        rate(count);
        count = 0;
        time = now;
      }
      const blocked = s.paused || (online && (!s.peer || s.remotePause));
      if (online && now - send > 14) {
        send = now;
        s.pc?.send(
          JSON.stringify({
            paused: s.paused,
            playing: true,
            ...(guest ? { pad: p, stroke: s.stroke } : { world: snapshot(g) }),
          }),
        );
      }
      if (now - hud > 55) {
        hud = now;
        update((x) => x + 1);
      }
      if (blocked) return;
      if (g.phase == "over") {
        if (!ended && !replay.play(v)) {
          ended = true;
          finish(true);
        }
        return;
      }
      if (!guest) {
        acc += dt;
        while (acc >= step) {
          g.tick();
          acc -= step;
        }
      } else {
        p.power = Math.max(0, p.power - dt * 2.7);
        p.reach *= 0.9;
      }
      v.ball.position.copy(g.pos);
      g.pads.forEach((pad, i) => {
        const b = v.bats[i];
        b.position.set(
          pad.x,
          pad.y + pad.reach * 0.28,
          (i ? -1 : 1) * (1.27 - pad.reach),
        );
        b.rotation.set(
          -pad.pitch * 0.7,
          pad.tilt * 0.58,
          0.39 + pad.roll * 0.63 + pad.tilt * 0.32,
        );
        b.scale.setScalar(i ? 1 : 1.15);
      });
      v.draw();
      if (g.phase == "live") replay.record(v);
    }
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", key);
      s.active = false;
      s.fx = undefined;
      v.dispose();
    };
  }, [g, guest, online, opts, s]);
  const message =
    g.phase == "serve"
      ? g.server
        ? "Opponent serving"
        : s.connected
          ? "Swing upward to serve"
          : "Click or press Space to serve"
      : g.phase == "point"
        ? g.point
          ? "Opponent scores"
          : "Your point"
        : g.phase == "over"
          ? "Winning point · Replay"
          : "";
  return (
    <main className="match">
      <div className="court" ref={el} />
      <div className="hud">
        <small>
          <Wifi size={16} /> {status}{" "}
          {hz > 0 && ` · ${hz} Hz${hz < 45 ? " · Low rate" : ""}`}{" "}
          {opts.debug && ` ${fps} FPS`}
        </small>
        <div className="score">
          <span>
            {!g.server ? "● " : ""}YOU <em>{g.sets[0]}</em>
          </span>
          <b>
            {g.score[0]} : {g.score[1]}
          </b>
          <span>
            <em>{g.sets[1]}</em> {online ? "RIVAL" : g.mode.toUpperCase()}
            {g.server ? " ●" : ""}
          </span>
          <small>
            RALLY {g.rally} · BEST OF {opts.best}
          </small>
        </div>
        <button aria-label="Pause" onClick={() => setPause(true)}>
          <Pause />
        </button>
      </div>
      {message && <strong className="hint">{message}</strong>}
      {(pause || waiting || end || failed) && (
        <div className="overlay">
          <section>
            <h2>
              {failed
                ? "WebGL 2 unavailable"
                : end
                  ? g.winner
                    ? "Match lost"
                    : "You win!"
                  : waiting
                    ? "Reconnecting"
                    : "Paused"}
            </h2>
            {waiting && (
              <p>
                {phone && !s.connected
                  ? "Scan to reconnect your paddle."
                  : "Waiting for your opponent to return or resume."}
              </p>
            )}
            {!s.connected && !end && !failed && (
              <>
                <QR id={id} />
                <p>Scan to connect your paddle</p>
              </>
            )}
            {pause && !failed && !end && (
              <button className="primary" onClick={() => setPause(false)}>
                <Play />
                Resume
              </button>
            )}
            <button onClick={exit}>Main Menu</button>
          </section>
        </div>
      )}
    </main>
  );
}
