import { useState, useEffect, useRef } from "react";
import { Euler, Quaternion, Vector3 } from "three";
import { packet } from "../shared/motion";
export type Wire = {
  send: (data: string | ArrayBuffer) => void;
  close: () => void;
};
export type Connect = (
  id: string,
  first: boolean,
  state: (msg: string) => void,
  receive: (data: string | ArrayBuffer) => void,
) => Wire;
export function Phone({ connect }: { connect: Connect }) {
  const [state, status] = useState("Connecting…"),
    [step, set] = useState(0),
    [error, err] = useState(""),
    [gain, g] = useState(1),
    [left, l] = useState(false),
    [haptic, h] = useState(true),
    [hz, rate] = useState(0),
    [wake, w] = useState(false);
  const [s] = useState(() => ({
    q: new Quaternion(),
    base: new Quaternion(),
    a: new Vector3(),
    angle: false,
    motion: false,
    enabled: false,
    ready: false,
    gain: 1,
    vibrate: true,
    audio: null as AudioContext | null,
  }));
  s.gain = gain * (left ? -1 : 1);
  s.vibrate = haptic;
  const link = useRef<Wire | null>(null);
  useEffect(() => {
    let frames = 0,
      then = performance.now(),
      lock: WakeLockSentinel | undefined;
    async function screen() {
      if (document.hidden) return;
      try {
        lock = await navigator.wakeLock.request("screen");
        w(true);
        lock.onrelease = () => w(false);
      } catch {
        w(false);
      }
    }
    screen();
    document.addEventListener("visibilitychange", screen);
    const key = location.hash.slice(1);
    if (!/^phone-[A-Z2-9]{10}$/.test(key)) {
      status("Scan the pairing QR on your computer again.");
      document.removeEventListener("visibilitychange", screen);
      lock?.release();
      return;
    }
    const wire = connect(key, false, status, (d) => {
      if (typeof d == "string") feedback(s, d);
    });
    link.current = wire;
    const k = Math.PI / 180;
    function orient(e: DeviceOrientationEvent) {
      if (e.beta == null || e.gamma == null) return;
      s.angle = true;
      s.q.setFromEuler(
        new Euler(e.beta * k, e.gamma * k, (e.alpha || 0) * k, "ZXY"),
      );
    }
    function move(e: DeviceMotionEvent) {
      // Some Android devices only expose acceleration including gravity.
      const a = e.acceleration?.x != null ? e.acceleration : e.accelerationIncludingGravity;
      if (a?.x == null) return;
      s.motion = true;
      if (!frames) then = performance.now();
      frames++;
      s.a.set(a.x, a.y || 0, a.z || 0);
      if (e.acceleration?.x == null) {
        const gravity = new Vector3(0, 0, 9.81).applyQuaternion(s.q.clone().invert());
        s.a.addScaledVector(gravity, s.a.dot(gravity) < 0 ? 1 : -1);
      }
      const up = s.a.clone().applyQuaternion(s.q).z;
      if (s.ready)
        wire.send(
          packet(s.base.clone().multiply(s.q), s.a.x, up, s.a.z, s.gain),
        );
      const t = performance.now();
      if (t - then >= 1000) {
        rate(Math.round((frames * 1000) / (t - then)));
        then = t;
        frames = 0;
      }
    }
    window.addEventListener("deviceorientation", orient);
    window.addEventListener("devicemotion", move);
    return () => {
      wire.close();
      lock?.release();
      document.removeEventListener("visibilitychange", screen);
      window.removeEventListener("deviceorientation", orient);
      window.removeEventListener("devicemotion", move);
    };
  }, [s, connect]);
  async function enable() {
    err("");
    if (!isSecureContext)
      return err("HTTPS required. Open the secure pairing link.");
    if (!window.DeviceOrientationEvent || !window.DeviceMotionEvent)
      return err("No gyroscope or motion API found.");
    try {
      s.audio ??= new AudioContext();
      void s.audio.resume();
      const result = await Promise.all(
        [DeviceMotionEvent, DeviceOrientationEvent].map(
          (v: any) => v.requestPermission?.() ?? "granted",
        ),
      );
      if (result.some((x) => x != "granted")) throw Error();
      set(1);
    } catch {
      err(
        "Motion permission denied. Allow motion in browser settings and reload.",
      );
    }
  }
  return (
    <main className={"phone " + (step == 2 ? "dim" : "")}>
      <section>
        <small>RALLY XR · CONTROLLER</small>
        <p>
          {state} · {hz} Hz {hz > 0 && hz < 45 ? " · Low rate" : ""}{" "}
          {wake ? " · Awake" : ""}
        </p>
        <h2>{step === 2 && !state.includes("ms") ? "Waiting for PC" : ["Motion paddle", "Calibrate", "Paddle active"][step]}</h2>
        <p>
          {step == 2
            ? state.includes("ms") ? "Rotate to slide. Swing upward to hit." : "Keep the game open on your computer. Scan its latest QR code if needed."
            : step
              ? "Hold your phone face up with its top pointing at the screen."
              : "Allow motion access to use your phone as a paddle."}
        </p>
        {error && <p role="alert">{error}</p>}
        <button
          className="primary"
          onClick={
            step == 0
              ? enable
              : () => {
                  if (!s.angle || !s.motion)
                    return err(
                      "No gyroscope or acceleration data. Check sensor access.",
                    );
                  err("");
                  s.base.copy(s.q).invert();
                  s.ready = true;
                  set(2);
                  link.current?.send("ready");
                }
          }
        >
          {["Enable Motion", "Calibrate", "Recalibrate"][step]}
        </button>
        <label>
          Sensitivity
          <input
            type="range"
            min="0.5"
            max="2"
            step=".05"
            value={gain}
            onChange={(e) => g(+e.target.value)}
          />
        </label>
        <button onClick={() => l(!left)}>{left ? "Left" : "Right"} hand</button>
        <button onClick={() => h(!haptic)}>
          Haptics: {haptic ? "On" : "Off"}
        </button>
      </section>
    </main>
  );
}
function feedback(
  s: { vibrate: boolean; audio: AudioContext | null },
  d: string,
) {
  const patterns: Record<string, number[]> = {
    smash: [32, 14, 38],
    hit: [17],
    serve: [22],
    net: [8, 18, 8],
    miss: [55, 40, 55],
    floor: [55, 40, 55],
  };
  if (!s.vibrate || !patterns[d]) return;
  if (navigator.vibrate?.(patterns[d])) return;
  document.body.animate(
    [{ filter: "brightness(4)" }, { filter: "brightness(1)" }],
    170,
  );
  const a = s.audio;
  if (a) {
    const o = a.createOscillator(),
      g = a.createGain();
    o.frequency.value = d == "smash" ? 320 : 580;
    o.connect(g).connect(a.destination);
    g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + 0.085);
    o.start();
    o.stop(a.currentTime + 0.09);
  }
}
