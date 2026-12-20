import { Vector3 } from 'three/src/math/Vector3.js'
import type { Quaternion } from 'three/src/math/Quaternion.js'
import { clamp } from '../shared/pose.ts'
import { SWEEP, orientation } from '../shared/motion.ts'

// Some phones only publish orientation when it changes. Integrate gyro yaw
// between reports and use reported headings as anchors, including across 0°.
export class Sensors {
  yaw = 0
  pitch = 0
  roll = 0
  yawRate = 0
  pitchRate = 0
  orientationTime = -Infinity
  motionTime = -Infinity
  private heading?: number
  private lastTurn = -Infinity
  private gravity = new Vector3()
  acceleration = new Vector3()

  orient(e: DeviceOrientationEvent, now: number) {
    if (e.beta == null || e.gamma == null) return
    this.pitch = e.beta
    this.roll = e.gamma
    if (e.alpha != null && Number.isFinite(e.alpha)) {
      if (this.heading == null || this.heading !== e.alpha) {
        this.yaw = e.alpha
        this.heading = e.alpha
        this.lastTurn = now
      }
    }
    this.orientationTime = now
  }
  motion(e: DeviceMotionEvent, now: number) {
    const dt = clamp((now - this.motionTime) / 1000, 0, 0.08)
    const rate = e.rotationRate
    const linear = e.acceleration?.x != null ? e.acceleration : null
    const a = linear ?? e.accelerationIncludingGravity
    if (a?.x == null && rate?.alpha == null && rate?.beta == null) return
    this.yawRate = rate?.alpha ?? 0
    this.pitchRate = rate?.beta ?? 0
    if (now - this.lastTurn > 80 && Math.abs(this.yawRate) > 1.5) this.yaw += this.yawRate * dt
    this.acceleration.set(a?.x ?? 0, a?.y ?? 0, a?.z ?? 0)
    if (!linear && a?.x != null) {
      if (!Number.isFinite(this.motionTime)) this.gravity.copy(this.acceleration)
      this.gravity.lerp(this.acceleration, 0.1)
      this.acceleration.sub(this.gravity)
    }
    this.motionTime = now
  }
  get pose() {
    return orientation(this.yaw, this.pitch, this.roll)
  }
}

// Relative travel over one short flat stroke. Stop integrating during rotation
// and at rest so small biases cannot accumulate indefinitely.
export class Sweep {
  metres = 0
  private speed = 0
  private last = -1
  private quiet = 0
  private duration = 0
  private axis = new Vector3()
  reset() {
    this.metres = this.speed = this.quiet = this.duration = 0
    this.last = -1
  }
  move(acc: Vector3, q: Quaternion, angularSpeed: number, now: number) {
    const dt = (now - this.last) / 1000
    const first = this.last < 0
    this.last = now
    if (first || dt <= 0 || dt > 0.12 || angularSpeed > 55 || acc.length() > 12) {
      this.speed = this.quiet = this.duration = 0
      return
    }
    const x = this.axis.copy(acc).applyQuaternion(q).x
    const a = Math.abs(x) < 0.22 ? 0 : clamp(x, -8, 8)
    this.quiet = a === 0 ? this.quiet + dt : 0
    if (this.quiet > 0.1) {
      this.duration = this.speed = 0
      return
    }
    this.duration += dt
    if (this.duration > 1.2) {
      this.speed = 0
      return
    }
    const next = clamp(this.speed + a * dt, -1.6, 1.6)
    this.metres = clamp(this.metres + (this.speed + next) * 0.5 * dt, -SWEEP, SWEEP)
    this.speed = next
  }
}
