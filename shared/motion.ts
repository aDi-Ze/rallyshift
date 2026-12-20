import { Quaternion } from 'three/src/math/Quaternion.js'
import { Euler } from 'three/src/math/Euler.js'
import { Vector3 } from 'three/src/math/Vector3.js'
import { pose, clamp } from './pose.ts'
const rad = Math.PI / 180
export function orientation(alpha: number, beta: number, gamma: number) {
  return new Quaternion().setFromEuler(new Euler(beta * rad, gamma * rad, alpha * rad, 'ZXY'))
}
// Milliseconds since page load, calibrated unit quaternion, linear acceleration in m/s², signed gain.
export function packet(q: Quaternion, a: Vector3, gain: number, t = performance.now()) {
  return new Float32Array([t, q.x, q.y, q.z, q.w, a.x, a.y, a.z, gain]).buffer
}
export class Motion {
  p = pose()
  q = new Quaternion()
  last = -1
  lastSwing = -1000
  reach = 0
  sample(data: ArrayBuffer) {
    if (data.byteLength !== 36) return false
    const v = new Float32Array(data)
    if (!v.every(Number.isFinite) || v[0] <= this.last) return false
    const dt = clamp((v[0] - this.last) / 1000, 0.004, 0.05)
    this.last = v[0]
    this.q.slerp(new Quaternion().fromArray(v, 1).normalize(), 1 - Math.exp(-dt * 108))
    // Neutral phone is flat, screen up, top edge pointing down the table.
    const e = new Euler().setFromQuaternion(this.q, 'ZXY'),
      p = this.p,
      gain = clamp(Math.abs(v[8]), 0.4, 2)
    const a = new Vector3().fromArray(v, 5).applyQuaternion(this.q).clampLength(0, 45)
    const strength = a.length(),
      decay = Math.exp(-dt * 10)
    p.vx = clamp(p.vx * decay + a.x * dt * 3, -4, 4)
    p.vy = clamp(p.vy * decay + a.z * dt * 3, -4, 4)
    p.power = clamp(Math.max(p.power * decay, (strength - 1.4) / 17), 0, 1)
    this.reach = clamp(this.reach * decay + Math.max(0, a.y) * dt * 0.18, 0, 0.23)
    p.left = v[8] < 0
    p.yaw = clamp(e.z, -0.62, 0.62)
    p.pitch = clamp(e.x, -0.55, 0.55)
    p.roll = clamp(e.y, -1, 1)
    p.x = clamp(-e.z * gain * 1.34, -0.89, 0.89)
    p.y = clamp(0.228 + e.x * 0.63 * gain, 0.105, 0.57)
    p.z = 1.36 - this.reach
    if (strength > 5.4 && v[0] - this.lastSwing > 420) {
      this.lastSwing = v[0]
      return true
    }
    return false
  }
}
