import { clamp, pose, type Pose } from './pose.ts'
export const dt = 1 / 240
export type Mode = 'bot' | 'machine' | 'online'
export type Cue =
  'serve' | 'light' | 'medium' | 'smash' | 'net' | 'table' | 'floor' | 'miss' | 'score' | 'swing'
export type EventFn = (kind: Cue, side: number, at: number[], speed: number) => void
export type Frame = {
  ball: number[]
  pads: Pose[]
  score: number[]
  games: number[]
  server: number
  rally: number
  phase: string
  winner: number
  point: number
  feeds: number
  returns: number
}
const sign = (i: number) => (i === 0 ? 1 : -1)
const radius = 0.02
/** Ball-centre distance from the blade centre that still counts as contact (blade ≈ 0.11 m + ball + margin). */
export const HIT_RADIUS = 0.165
/**
 * Contact assist: as the ball closes in on a paddle, pull the paddle's height (strongly) and
 * lateral position (gently) toward the ball. Matching ball height in 3D with a mouse or phone
 * tilt is very hard, so without this most swings pass just above or below the ball.
 * Pure function of pose + ball position so the renderer can show the exact collision paddle.
 * `side` 0 = near/+z end, 1 = far/-z end; `ball` is in world coordinates.
 */
export function assistPose<P extends Pose>(p: P, ball: number[], side: number, out: P = { ...p }): P {
  if (out !== p) Object.assign(out, p)
  const d = sign(side),
    lz = ball[2] * d,
    gap = p.z - lz
  if (lz <= 0 || gap < -0.06 || gap > 0.75) return out
  const k = clamp(1 - gap / 0.75, 0, 1)
  out.y = clamp(p.y + (ball[1] - p.y) * 0.9 * k, 0.05, 0.6)
  out.x = p.x + (ball[0] * d - p.x) * 0.35 * k
  return out
}
export class Game {
  f: Frame = {
    ball: [0, 0.26, 1.45],
    pads: [pose(), pose()],
    score: [0, 0],
    games: [0, 0],
    server: 0,
    rally: 0,
    phase: 'serve',
    winner: -1,
    point: -1,
    feeds: 0,
    returns: 0,
  }
  v = [0, 0, 0]
  spin = [0, 0, 0]
  last = 0
  bounces = 0 // -1 requires the server's own bounce
  netServe = false
  serving = false
  wait = 0
  elapsed = 0
  time = 0
  previous = [pose(), pose()]
  error = 0
  mode: Mode
  best: number
  level: number
  /** Accessibility assists: contact assist + early (pre-bounce) contact counts as a return. */
  assist = true
  raw = [pose(), pose()]
  emit: EventFn = () => {}
  constructor(mode: Mode = 'bot', best = 3, level = 1) {
    this.mode = mode
    this.best = best
    this.level = level
    if (mode === 'machine') this.f.server = 1
  }
  cue(k: Cue, i = this.last) {
    this.emit(k, i, [...this.f.ball], Math.hypot(...this.v))
  }
  serve(i: number) {
    const f = this.f
    if (f.phase !== 'serve' || f.server !== i) return
    const p = f.pads[i],
      d = sign(i),
      machine = this.mode === 'machine'
    this.last = i
    this.bounces = machine ? 0 : -1
    this.serving = !machine
    this.netServe = false
    f.phase = 'live'
    f.point = -1
    this.elapsed = 0
    f.feeds++
    f.ball = [d * clamp(p.x, -0.61, 0.61), machine ? 0.36 : 0.26, 1.44 * d]
    const target = machine
      ? 0.54 * Math.sin(f.feeds * 2.4)
      : clamp(-d * p.yaw * 1.3 + p.vx * 0.035 * d, -0.47, 0.47)
    this.v = [(target - f.ball[0]) * 1.5, machine ? 2 : -1.35, -d * (machine ? 4.15 : 4.25)]
    this.spin = [0, 0, 0]
    this.error = (Math.random() - 0.5) * 0.1
    this.cue('serve')
  }
  award(i: number) {
    const f = this.f
    f.phase = 'point'
    f.point = i
    this.wait = 1.45
    this.cue('miss', 1 - i)
    this.cue('score', i)
    if (this.mode === 'machine') return
    const a = ++f.score[i],
      b = f.score[1 - i]
    if (a >= 11 && a - b >= 2) {
      f.games[i]++
      this.wait = 2.3
      f.phase = 'game'
      if (f.games[i] > this.best / 2) {
        f.winner = i
        f.phase = 'over'
      }
    } else if ((a + b) % 2 === 0 || Math.min(a, b) >= 10) f.server = 1 - f.server
  }
  bot() {
    const f = this.f,
      p = f.pads[1]
    const incoming = f.phase === 'live' && this.v[2] < 0
    const lead = incoming ? clamp((f.ball[2] + 1.35) / -this.v[2], 0, 0.36) : 0
    const goal = incoming ? -f.ball[0] - this.v[0] * lead + this.error : 0
    const rate = (0.94 + this.level * 0.52) * dt
    p.x += clamp(goal - p.x, -rate, rate)
    p.y += clamp((incoming && this.bounces === 1 ? f.ball[1] : 0.215) - p.y, -rate, rate)
    p.y = clamp(p.y, 0.11, 0.48)
    p.yaw = 0.22 * Math.sin(this.time * 3.7)
    p.power = 0.12 + this.level * 0.14
    if (f.server === 1 && f.phase === 'serve' && this.elapsed > 1.1) this.serve(1)
  }
  tick() {
    this.time += dt
    this.elapsed += dt
    const f = this.f
    if (f.phase === 'over') return
    if (this.mode !== 'online') this.bot()
    if (f.phase === 'serve') {
      const d = sign(f.server)
      f.ball = [
        clamp(f.pads[f.server].x, -0.61, 0.61) * d,
        0.41 + Math.sin(this.time * 4) * 0.014,
        1.43 * d,
      ]
    } else if (f.phase === 'live') {
      this.integrate()
    } else if ((this.wait -= dt) <= 0) {
      if (f.phase === 'game') {
        f.score = [0, 0]
        f.server = (f.games[0] + f.games[1]) % 2
      }
      f.rally = 0
      f.phase = 'serve'
      this.elapsed = 0
    }
    for (let i = 0; i < 2; i++) Object.assign(this.previous[i], f.pads[i])
  }
  advance(seconds: number, inputs: Pose[]) {
    // Interpolate the swept paddle path across all fixed substeps of this frame.
    this.acc += Math.min(0.15, seconds)
    const count = Math.floor(this.acc / dt)
    for (let step = count; step > 0; step--) {
      for (let i = 0; i < inputs.length; i++) {
        // Interpolate between raw inputs, then apply the contact assist on top (not cumulatively).
        const a = this.raw[i],
          b = inputs[i]
        const r = (this.raw[i] = {
          ...b,
          x: a.x + (b.x - a.x) / step,
          y: a.y + (b.y - a.y) / step,
          z: a.z + (b.z - a.z) / step,
        })
        this.f.pads[i] =
          this.assist && this.f.phase === 'live' ? assistPose(r, this.f.ball, i) : { ...r }
      }
      this.tick()
      this.acc -= dt
    }
  }
  acc = 0
  integrate() {
    const f = this.f,
      b = f.ball,
      v = this.v,
      [wx, wy, wz] = this.spin
    const [u, h, w] = v,
      drag = 0.103 * Math.hypot(u, h, w),
      magnus = 0.0018
    v[0] += dt * (-drag * u + magnus * (wy * w - wz * h))
    v[1] += dt * (-9.81 - drag * h + magnus * (wz * u - wx * w))
    v[2] += dt * (-drag * w + magnus * (wx * h - wy * u))
    for (let i = 0; i < 3; i++) this.spin[i] *= 0.999
    // Earliest time of impact against finite planes, then integrate remaining time.
    let left = dt
    for (let n = 0; n < 6 && left > 1e-8; n++) {
      const [x, y, z] = b,
        [dx, dy, dz] = v
      let t = left,
        kind = '',
        side = dz > 0 ? 0 : 1
      if (dy < 0) {
        const hit = (radius - y) / dy
        if (hit >= 0 && hit <= t && Math.abs(x + dx * hit) <= 0.7625 && Math.abs(z + dz * hit) <= 1.37) {
          kind = 'table'
          t = hit
        }
      }
      if (dz * z < 0) {
        const hit = (Math.sign(z) * radius - z) / dz
        if (
          hit >= 0 &&
          hit <= t &&
          Math.abs(x + dx * hit) < 0.893 &&
          y + dy * hit <= 0.1725 &&
          y + dy * hit >= -0.02
        ) {
          kind = 'net'
          t = hit
        }
      }
      if (this.mode !== 'machine' || side === 0) {
        const d = sign(side),
          a = this.previous[side],
          p = f.pads[side]
        const nx = Math.sin(p.yaw) * Math.cos(p.pitch),
          ny = -Math.sin(p.pitch),
          nz = Math.cos(p.yaw) * Math.cos(p.pitch)
        const dist = (X: number, Y: number, Z: number, pad: Pose) =>
          (X * d - pad.x) * nx + (Y - pad.y) * ny + (Z * d - pad.z) * nz + 0.029
        const start = dist(x, y, z, a),
          end = dist(x + dx * left, y + dy * left, z + dz * left, p)
        if (start <= 0 && end >= 0 && end > start) {
          const q = -start / (end - start),
            hit = left * q
          const rx = (x + dx * hit) * d - a.x - (p.x - a.x) * q,
            ry = y + dy * hit - a.y - (p.y - a.y) * q,
            rz = (z + dz * hit) * d - a.z - (p.z - a.z) * q
          if (hit <= t && rx * rx + ry * ry + rz * rz < HIT_RADIUS ** 2) {
            kind = 'paddle'
            t = hit
          }
        }
      }
      for (let i = 0; i < 3; i++) b[i] += v[i] * t
      left -= t
      if (!kind) break
      if (kind === 'table') {
        this.cue('table')
        const end = b[2] > 0 ? 0 : 1
        if (this.bounces === 1) return this.award(this.last)
        if (end !== (this.bounces === -1 ? this.last : 1 - this.last)) return this.award(1 - this.last)
        this.bounces++
        if (this.netServe && this.bounces === 1) {
          f.phase = 'let'
          this.wait = 1.1
          return
        }
        v[1] *= -0.9
        v[0] = v[0] * 0.967 + wz * 0.0016
        v[2] = v[2] * 0.967 - wx * 0.0016
        b[1] = radius + 0.00001
      } else if (kind === 'net') {
        this.cue('net')
        if (this.serving) this.netServe = true
        if (b[1] > 0.148) {
          v[1] = Math.abs(v[1]) * 0.6 + 0.42
          v[2] *= 0.68
          b[2] = Math.sign(v[2]) * 0.0201
        } else {
          v[2] *= -0.21
          v[1] *= 0.47
          b[2] = Math.sign(v[2]) * 0.0201
        }
      } else {
        // Hitting your own shot again: lose the point.
        if (side === this.last) return this.award(1 - side)
        if (this.bounces !== 1) {
          // Ball already past the receiver's end line without touching their court: it was long,
          // so the receiver wins the point (ITTF: not an obstruction).
          if (Math.abs(b[2]) > 1.37 && this.bounces >= 0) return this.award(side)
          // Touched before it bounced over the table: obstruction under ITTF rules. With the
          // assist on, the early touch is accepted as a return instead of silently losing.
          if (!this.assist || this.bounces < 0) return this.award(this.last)
        }
        this.returnBall(side)
        if (this.mode === 'machine') {
          f.returns++
        }
      }
    }
    if (b[1] < -0.74 || Math.abs(b[2]) > 3.8 || this.elapsed > 12) {
      if (b[1] < -0.74) this.cue('floor')
      this.award(this.bounces === 1 ? this.last : 1 - this.last)
    }
  }
  returnBall(i: number) {
    const f = this.f,
      p = f.pads[i],
      d = sign(i),
      [x, y, z] = f.ball
    // Assisted arc aims at a legal landing zone. Racket speed, face and swipe modify it.
    const power = clamp(p.power, 0, 1),
      speed = clamp(2.35 + 0.55 * Math.abs(this.v[2]) + power * 2.7, 3.9, 7.2)
    const flight = ((Math.abs(z) + 0.78) / speed) * 1.13
    const aim = clamp(-1.35 * p.yaw + p.vx * 0.085 + p.x * 0.22, -0.8, 0.8) * d
    this.v = [
      ((aim - x) / flight) * 1.11,
      Math.max(1.36, 5.16 * flight + (0.02 - y) / flight) + p.pitch * 0.58 + p.vy * 0.075,
      -d * speed,
    ]
    this.spin = [-d * (p.vy * 12 + p.pitch * 62), p.vx * 15 + p.roll * 34, p.roll * 23]
    this.last = i
    this.bounces = 0
    this.serving = false
    this.elapsed = 0
    f.rally++
    this.error = (Math.random() - 0.5) * (0.39 - 0.117 * this.level)
    this.cue(power > 0.76 ? 'smash' : power > 0.26 ? 'medium' : 'light')
  }
}
