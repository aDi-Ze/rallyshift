import type { Frame } from '../shared/game'
type Sample = { t: number; f: Frame }
export class Replay {
  history: Sample[] = []
  start = 0
  record(t: number, f: Frame) {
    if (f.phase === 'live') {
      this.history.push({ t, f: structuredClone(f) })
      while (this.history[0]?.t < t - 1700) this.history.shift()
    } else if (f.phase === 'serve') {
      this.history = []
      this.start = 0
    }
    if (f.phase === 'over' && !this.start) this.start = t
  }
  view(t: number) {
    const a = this.history
    if (!this.start || a.length < 2) return
    const at = a[0].t + (t - this.start) * 0.36
    const i = a.findIndex((s) => s.t >= at)
    if (i < 0) return
    if (!i) return a[0].f
    const l = a[i - 1],
      r = a[i],
      k = (at - l.t) / (r.t - l.t)
    return { ...l.f, ball: l.f.ball.map((v, j) => v + (r.f.ball[j] - v) * k) }
  }
}
