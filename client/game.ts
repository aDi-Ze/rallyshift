import { Vector3 as V, MathUtils } from "three";
const clamp = MathUtils.clamp;
export const step = 1 / 240;
export const paddle = () => ({
  x: 0,
  y: 0.17,
  tilt: 0,
  pitch: 0,
  roll: 0,
  power: 0,
  side: 0,
  reach: 0,
});
export class Game {
  reaction = 0;
  error = 0;
  pos = new V();
  vel = new V();
  spin = new V();
  pads = [paddle(), paddle()];
  score = [0, 0];
  sets = [0, 0];
  server = 0;
  last = 0;
  rally = 0;
  phase = "serve";
  wait = 0;
  winner = -1;
  bounce = 0;
  serveNet = false;
  clock = 0;
  point = -1;
  constructor(
    public mode = "AI",
    public best = 3,
    public cue = (event: string, _player: number) => {
      void event;
    },
  ) {
    this.reset();
  }
  reset() {
    for (const p of this.pads) {
      p.power = 0;
      p.reach = 0;
    }
    this.phase = "serve";
    this.rally = this.bounce = 0;
    this.serveNet = false;
    this.vel.setScalar(0);
    this.spin.setScalar(0);
    if (this.mode == "Machine") this.server = 1;
    this.place();
  }
  place() {
    this.pos.set(
      this.pads[this.server].x * 0.7,
      0.26,
      this.server ? -1.39 : 1.39,
    );
  }
  award(i: number) {
    this.point = i;
    this.score[i]++;
    this.phase = "point";
    this.wait = 1.45;
    this.cue("score", i);
    let n = this.score[0] + this.score[1];
    this.server =
      (this.sets[0] + this.sets[1] + (n < 20 ? Math.floor(n / 2) : n - 10)) % 2;
    if (this.score[i] >= 11 && this.score[i] - this.score[1 - i] >= 2) {
      this.sets[i]++;
      if (this.sets[i] > this.best / 2) {
        this.winner = i;
        this.phase = "over";
      } else {
        this.wait = 2.6;
        this.server = (this.sets[0] + this.sets[1]) % 2;
      }
    }
  }
  hit(i: number, serve = false) {
    const p = this.pads[i],
      dir = i ? 1 : -1,
      s = clamp(p.power, 0, 1),
      v = serve
        ? 4.35 + s * 0.42
        : clamp(1.42 + 0.64 * Math.abs(this.vel.z) + 1.95 * s, 3.85, 6.4);
    const target =
      i && this.mode != "Online"
        ? Math.sin(this.clock * 4) * 0.48
        : clamp((p.tilt * 0.7 + p.side * 0.48) * dir * -1, -0.84, 0.84);
    const t = (serve ? 2.25 : 2.17) / v;
    this.vel.set(
      (target - this.pos.x) / t + this.vel.x * 0.065,
      serve
        ? -1.06
        : clamp(
            (0.025 - this.pos.y) / t +
              5.25 * t +
              0.12 +
              p.pitch * 0.58 +
              s * 0.21,
            0.8,
            3.65,
          ),
      dir * v,
    );
    this.spin.set(dir * (s * 24 + p.pitch * 48), p.side * 36, 0);
    if (!i) {
      this.reaction = this.clock + 0.115 + Math.random() * 0.11;
      this.error = (Math.random() - 0.5) * (serve ? 0.105 : 0.29 + s * 0.15);
    }
    this.last = i;
    this.bounce = serve ? -1 : 0;
    this.phase = "live";
    if (!serve) this.rally++;
    this.cue(serve ? "serve" : s > 0.78 ? "smash" : "hit", i);
    p.power = 0;
  }
  tick() {
    const dt = step,
      b = this.pos,
      v = this.vel;
    this.clock += dt;
    this.wait -= dt;
    if (this.phase == "over") return;
    if (this.phase == "point") {
      if (this.wait <= 0) {
        if (
          Math.max(...this.score) >= 11 &&
          Math.abs(this.score[0] - this.score[1]) >= 2
        )
          this.score = [0, 0];
        this.reset();
      }
      return;
    }
    const ai = this.pads[1];
    if (this.mode != "Online") {
      ai.x += clamp(
        (v.z < 0 && this.clock >= this.reaction ? b.x + this.error : 0) - ai.x,
        -0.0058,
        0.0058,
      );
      ai.y = clamp(b.y, 0.12, 0.33);
      if (this.phase == "serve" && this.server == 1 && this.wait < -0.8)
        ai.power = 0.5;
      else if (this.mode == "AI" && b.z < -0.82 && v.z < 0) ai.power = 0.44;
    }
    if (this.phase == "serve") {
      this.place();
      if (this.pads[this.server].power > 0.08) this.hit(this.server, true);
      return;
    }
    const old = b.clone();
    v.addScaledVector(new V().crossVectors(this.spin, v), 0.0018 * dt);
    v.multiplyScalar(1 - 0.089 * v.length() * dt);
    v.y -= 9.81 * dt;
    this.spin.multiplyScalar(0.998);
    b.addScaledVector(v, dt);
    const at = (a: number, d: number, h: number) =>
      old.clone().lerp(b, (h - a) / (d - a));
    if (old.y >= 0.02 && b.y < 0.02) {
      const q = at(old.y, b.y, 0.02);
      if (Math.abs(q.x) <= 0.773 && Math.abs(q.z) <= 1.38) {
        const side = +(q.z < 0);
        if (this.bounce == 1) return this.award(this.last);
        if ((side == this.last) != (this.bounce == -1))
          return this.award(1 - this.last);
        if (this.serveNet && this.bounce == 0) {
          this.reset();
          this.wait = 0;
          return;
        }
        this.bounce++;
        b.y = 0.02 + (0.02 - b.y) * 0.87;
        v.y *= -0.87;
        v.x = v.x * 0.966 + this.spin.z * 0.002;
        v.z = v.z * 0.966 - this.spin.x * 0.002;
        this.cue("bounce", side);
      }
    }
    const nz = Math.sign(old.z) * 0.02;
    if (Math.abs(old.z) > 0.02 && (old.z - nz) * (b.z - nz) <= 0) {
      const q = at(old.z, b.z, nz);
      if (Math.abs(q.x) < 0.84 && q.y < 0.172 && q.y > -0.02) {
        b.z = nz;
        this.cue("net", this.last);
        if (q.y > 0.15) {
          v.y = Math.abs(v.y) * 0.5 + 0.44;
          v.z *= 0.74;
          this.serveNet = this.rally == 0;
        } else {
          v.z *= -0.21;
          v.y *= 0.35;
        }
      }
    }
    const i = 1 - this.last,
      p = this.pads[i],
      sign = i ? -1 : 1;
    const plane = 1.27 - p.reach,
      near = old.z * sign,
      far = b.z * sign;
    if (
      far >= plane - 0.03 &&
      near <= plane + 0.12 &&
      far > near &&
      p.power > 0.04 &&
      this.bounce === 1
    ) {
      const q = old.clone().lerp(b, clamp((plane - near) / (far - near), 0, 1));
      if (Math.hypot(q.x - p.x, (q.y - p.y) * 0.78) < 0.158) {
        b.copy(q);
        this.hit(i);
        return;
      }
    }
    if (b.y < -0.74 || Math.abs(b.z) > 2.25 || Math.abs(b.x) > 2) {
      this.cue(b.y < -0.74 ? "floor" : "miss", i);
      this.award(this.bounce == 1 ? this.last : i);
    }
    for (const p of this.pads) {
      p.power = Math.max(0, p.power - dt * 2.7);
      p.reach *= 0.97;
    }
  }
}
