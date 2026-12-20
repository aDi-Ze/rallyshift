import { Quaternion } from 'three/src/math/Quaternion.js'
import { Euler } from 'three/src/math/Euler.js'
import { defaultSpans } from '../shared/motion.ts'
import { clamp } from '../shared/pose.ts'

const deg = 180 / Math.PI
export const steps = [
  [
    'Straight ahead',
    '↑',
    'Hold the phone flat, screen up. Point the top edge at the PC and tap Set straight.',
  ],
  [
    'Turn right 90°',
    '↱',
    'Keep the screen up. Turn the top edge right. Hold or tap to save a comfortable angle.',
  ],
  ['Turn left 90°', '↰', 'Turn back through center until the top edge points left. Hold it there.'],
  ['Tilt forward 45°', '↘', 'Face the PC again. Lower the top edge 45° toward the floor and hold.'],
  ['Tilt back 45°', '↖', 'Lift the top edge 45° above level and hold.'],
  [
    'Try your paddle',
    '↔',
    'Slide 15 cm each way and tilt to test the face. Return to center and tap Start playing.',
  ],
]
type Ack = { probe: number; stamp: number; x: number; y: number }
export class Calibration {
  step = 0
  spans = defaultSpans()
  offset = new Quaternion()
  private mean = new Quaternion()
  private since = -1
  private last = -1
  private samples = 0
  private ack?: Ack
  private id: number
  progress = 0
  readout = ''
  aligned = false
  usable = false
  hint = ''
  constructor(id: number) {
    this.id = id
  }
  get probe() {
    return this.id + this.step
  }
  relative(q: Quaternion) {
    return this.step === 0 ? new Quaternion() : this.offset.clone().multiply(q)
  }
  resetHold() {
    this.since = -1
    this.samples = 0
    this.progress = 0
  }
  receive(ack: Ack) {
    if (
      ack.probe === this.probe &&
      [ack.stamp, ack.x, ack.y].every(Number.isFinite) &&
      ack.stamp > (this.ack?.stamp ?? -1)
    )
      this.ack = ack
  }
  connected(now: number) {
    return !!this.ack && now - this.ack.stamp >= 0 && now - this.ack.stamp < 1000
  }
  // Sample real sensor events, not the timer that retransmits the last orientation.
  observe(q: Quaternion, now: number) {
    const relative = this.step === 0 ? q : this.relative(q)
    const e = new Euler().setFromQuaternion(relative, 'ZXY')
    const right = -e.z * deg,
      forward = -e.x * deg
    const yaw = this.step === 1 ? 90 : this.step === 2 ? -90 : 0
    const pitch = this.step === 3 ? 45 : this.step === 4 ? -45 : 0
    const turnError = this.step === 0 ? 0 : Math.abs(right - yaw)
    const tiltError = Math.abs(forward - pitch)
    const roll = Math.abs(e.y * deg)
    const level = Math.abs(forward) < 22 && roll < 28
    this.aligned = yaw
      ? turnError <= 14 && level
      : pitch
        ? tiltError <= 10 && turnError < 23 && roll < 28
        : level && turnError < 22
    this.usable = yaw
      ? right * Math.sign(yaw) >= 35 && Math.abs(right) <= 110 && level
      : pitch
        ? forward * Math.sign(pitch) >= 16 && Math.abs(forward) <= 60 && turnError < 28 && roll < 32
        : this.aligned
    this.hint =
      roll >= 28
        ? 'Keep the screen facing up'
        : !yaw && turnError >= 22
          ? 'Point the top edge toward the PC'
          : !pitch && !level
            ? 'Hold the phone closer to level'
            : yaw
              ? 'Turn the top edge ' + (yaw > 0 ? 'right' : 'left')
              : pitch
                ? pitch > 0
                  ? 'Lower the top edge'
                  : 'Lift the top edge'
                : 'Hold steady'
    const angle = yaw ? right : forward
    this.readout =
      this.step === 0 || this.step === 5
        ? this.aligned
          ? 'Level'
          : this.step === 5 && turnError > 12
            ? 'Point straight ahead'
            : 'Level the screen'
        : Math.round(Math.abs(angle)) +
          '° ' +
          (yaw ? (angle >= 0 ? 'right' : 'left') : angle >= 0 ? 'forward' : 'back')
    if (!this.usable || now - this.last > 350 || this.mean.angleTo(q) * deg > 7) this.resetHold()
    this.last = now
    if (!this.usable) return
    if (this.since < 0) {
      this.since = now
      this.mean.copy(q)
    }
    this.mean.slerp(q, 1 / ++this.samples)
    this.progress = clamp(Math.min((now - this.since) / 420, this.samples / 3), 0, 1)
  }
  // The PC must have decoded a fresh motion packet for this pose, in the right direction.
  confirmed(now: number, manual = false) {
    if (
      !this.ack ||
      !this.connected(now) ||
      now - this.last > 250 ||
      !this.usable ||
      (!manual && !this.aligned) ||
      this.progress < (manual ? 0.22 : 1) ||
      this.ack.stamp < this.since + (manual ? 50 : 180)
    )
      return false
    const { x, y } = this.ack
    if (this.step === 1) return x > 0.29
    if (this.step === 2) return x < -0.29
    if (this.step === 3) return y < 0.194
    if (this.step === 4) return y > 0.32
    return this.step === 5 || (Math.abs(x) < 0.14 && Math.abs(y - 0.228) < 0.08)
  }
  advance(now: number, manual = false) {
    if (!this.confirmed(now, manual)) return false
    if (this.step === 0) this.offset.copy(this.mean).invert()
    else if (this.step <= 4) {
      const e = new Euler().setFromQuaternion(this.relative(this.mean), 'ZXY')
      this.spans[this.step - 1] = Math.abs(this.step <= 2 ? e.z : e.x)
    }
    if (this.step === 5) this.offset.copy(this.mean).invert()
    this.step++
    this.resetHold()
    this.ack = undefined
    this.readout = ''
    this.aligned = false
    this.usable = false
    return true
  }
}
