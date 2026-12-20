import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { Calibration } from '../controller/calibration.ts'
import { Motion, orientation, defaultSpans, guidedPacket } from '../shared/motion.ts'
import { Game } from '../shared/game.ts'
const rad = Math.PI / 180
const delta = (a, b) => assert.ok(Math.abs(a - b) < 0.001, a + ' vs ' + b)
const still = new Vector3()
test('guide requires stability, fresh matching PC positions and the right turn direction', () => {
  const g = new Calibration(7)
  const center = orientation(352, 0, 0)
  const hold = (alpha, beta, t) => {
    for (let i = 0; i <= 600; i += 20) g.observe(orientation(alpha, beta, 0), t + i)
  }
  for (let i = 0; i < 600; i += 20) g.observe(orientation(i % 40 ? 20 : 352, 0, 0), i)
  assert.ok(g.progress < 1)
  hold(352, 0, 610)
  assert.equal(g.advance(1210), false)
  g.receive({ probe: 7, stamp: 1170, x: 0, y: 0.228 })
  assert.ok(g.advance(1210))
  delta(g.relative(center).angleTo(orientation(0, 0, 0)), 0)
  hold(82, 0, 1300)
  assert.equal(g.aligned, false)
  hold(264, 0, 2000)
  g.receive({ probe: 7, stamp: 2560, x: 0.88, y: 0.228 })
  assert.equal(g.advance(2600), false)
  g.receive({ probe: 8, stamp: 2570, x: -0.88, y: 0.228 })
  assert.equal(g.advance(2600), false)
  g.receive({ probe: 8, stamp: 2580, x: 0.88, y: 0.228 })
  assert.equal(g.confirmed(3400), false)
  assert.ok(g.advance(2600))
  for (const [alpha, beta, t, x, y] of [
    [86, 0, 2700, -0.89, 0.228],
    [352, -42, 3400, 0, 0.105],
    [352, 49, 4100, 0, 0.57],
    [352, 0, 4800, 0, 0.228],
  ]) {
    hold(alpha, beta, t)
    g.receive({ probe: g.probe, stamp: t + 580, x, y })
    assert.ok(g.advance(t + 600))
  }
  assert.equal(g.step, 6)
  ;[88, 94, 42, 49].forEach((v, i) => delta(g.spans[i], v * rad))
})
test('independent measured spans map to both ends, half travel and center without saturating early', () => {
  const spans = [84, 95, 47, 42].map((v) => v * rad)
  for (const [alpha, beta, x, y, yaw, pitch] of [
    [-84, 0, 0.89, 0.228, -0.62, 0],
    [95, 0, -0.89, 0.228, 0.62, 0],
    [-42, 0, 0.445, 0.228, -0.31, 0],
    [0, -47, 0, 0.105, 0, -0.55],
    [0, 42, 0, 0.57, 0, 0.55],
    [0, 0, 0, 0.228, 0, 0],
  ]) {
    const m = new Motion()
    for (let i = 0; i < 8; i++)
      m.sample(guidedPacket(orientation(alpha, beta, 0), still, 1, spans, 0, 0, 0, 1200 + i * 15))
    for (const [a, b] of [
      [m.p.x, x],
      [m.p.y, y],
      [m.p.yaw, yaw],
      [m.p.pitch, pitch],
    ])
      delta(a, b)
  }
})
test('gyro wrist flick is debounced and tilt changes the return arc and spin', () => {
  const m = new Motion()
  const swing = (t) => guidedPacket(orientation(0, -10, 0), still, 1, defaultSpans(), -110, -315, 0, t)
  assert.ok(m.sample(swing(1400)))
  assert.ok(!m.sample(swing(1460)))
  assert.ok(m.p.power > 0.7 && m.p.vx > 0 && m.p.vy < 0)
  function shot(beta) {
    const g = new Game()
    const p = new Motion()
    p.sample(guidedPacket(orientation(0, beta, 0), still, 1, defaultSpans(), 0, 0, 0, 1500))
    g.f.ball = [0, 0.23, 1.33]
    g.v = [0, 0, 4]
    g.f.pads[0] = p.p
    g.returnBall(0)
    return g
  }
  const forward = shot(-45),
    back = shot(45)
  assert.ok(forward.v[1] < back.v[1])
  assert.ok(forward.spin[0] * back.spin[0] < 0)
})
