import { Quaternion, Euler, MathUtils } from "three";
import { paddle } from "../client/game";
export type Pad = ReturnType<typeof paddle>;
export function packet(
  q: Quaternion,
  x: number,
  up: number,
  z: number,
  gain: number,
) {
  return new Float32Array([
    performance.now(),
    q.x,
    q.y,
    q.z,
    q.w,
    x,
    up,
    z,
    gain,
  ]).buffer;
}
export class Motion {
  rot = new Quaternion();
  velocity = 0;
  last = -1;
  cool = 0;
  rate = 0;
  count = 0;
  since = 0;
  apply(data: ArrayBuffer, p: Pad) {
    const a = new Float32Array(data);
    if (a.length !== 9 || !a.every(Number.isFinite)) return;
    const t = a[0],
      dt = MathUtils.clamp((t - this.last) / 1000, 0.004, 0.04);
    if (t === this.last) return;
    this.last = t;
    if (!this.since) this.since = t;
    this.count++;
    if (t - this.since > 1000) {
      this.rate = this.count;
      this.count = 0;
      this.since = t;
    }
    this.rot.slerp(
      new Quaternion().fromArray(a, 1).normalize(),
      1 - Math.exp(-105 * dt),
    );
    const e = new Euler().setFromQuaternion(this.rot, "ZXY");
    const limit = MathUtils.clamp;
    p.tilt = limit(-e.z + e.y * 0.45, -1, 1);
    p.pitch = limit(e.x, -0.7, 0.7);
    p.roll = e.y;
    p.x = limit(p.tilt * 1.08 * a[8], -0.85, 0.85);
    p.y = limit(0.17 + e.x * 0.27 * Math.abs(a[8]), 0.115, 0.43);
    this.velocity = Math.max(0, this.velocity * Math.exp(-9 * dt) + a[6] * dt);
    this.cool -= dt;
    if (this.velocity > 0.14 && a[6] > 1.6 && this.cool <= 0) {
      p.power = limit(0.29 + this.velocity * 0.72 + a[6] * 0.024, 0.34, 1);
      p.side = limit(a[5] / 12, -1, 1);
      p.reach = p.power * 0.108;
      this.cool = 0.235;
      this.velocity = 0;
      return true;
    }
    return false;
  }
}
