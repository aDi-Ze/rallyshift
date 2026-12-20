import { Court } from './scene'
import type { Match } from './match'
import { Replay } from './replay'
import type { Sound } from './audio'
import { mouse, clamp, pose } from '../shared/pose'
import { assistPose } from '../shared/game'
export class Play {
  court: Court
  m: Match
  replay = new Replay()
  replaying = false
  lastMove = 0
  lastSwing = 0
  shown = pose()
  constructor(match: Match, sound: Sound, neon: boolean, quality: number) {
    this.m = match
    const c = (this.court = new Court(neon, quality))
    match.effects = (kind, side, at, speed) => {
      sound.play(kind, at, speed)
      c.fx.trigger(kind, at)
    }
  }
  move(x: number, y: number) {
    const now = performance.now(),
      m = this.m,
      old = m.pointer
    const p = mouse(x, y),
      dt = Math.max(0.012, (now - this.lastMove) / 1000)
    p.vx = clamp((p.x - old.x) / dt, -4, 4)
    p.vy = clamp((p.y - old.y) / dt, -4, 4)
    p.power = Math.max(old.power, Math.hypot(p.vx, p.vy) * 0.17)
    m.pointer = p
    this.lastMove = now
    if (m.active && m.usingMouse && p.power > 0.8 && now - this.lastSwing > 460) {
      m.effects('swing', m.me, [p.x, p.y, p.z], 4)
      this.lastSwing = now
    }
  }
  draw(now: number) {
    const m = this.m,
      f = m.frame
    if (now - this.lastMove > 90) m.pointer.vx = m.pointer.vy = 0
    this.replay.record(now, f)
    const r = this.replay.view(now),
      v = r || f
    this.replaying = !!r
    const [x, y, z] = v.ball
    // Show the local paddle where the physics will collide it (same contact assist as the host).
    const mine =
      r || f.phase !== 'live' || !m.game.assist ? (r ? r.pads[m.me] : m.pad) : assistPose(m.pad, f.ball, m.me, this.shown)
    this.court.draw(mine, v.pads[1 - m.me], m.me ? [-x, y, -z] : v.ball, !!r)
  }
}
