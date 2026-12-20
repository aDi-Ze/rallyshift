import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../shared/game.ts'
test('deuce, service changes, alternate first server and best of 3/5', () => {
  for (const best of [3, 5]) {
    const g = new Game('online', best)
    for (let j = 0; j <= Math.floor(best / 2); j++) {
      assert.equal(g.f.server, j % 2)
      for (let i = 0; i < 10; i++) {
        g.award(0)
        g.award(1)
      }
      const server = g.f.server
      g.award(0)
      assert.equal(g.f.server, 1 - server)
      assert.equal(g.f.winner, -1)
      g.award(0)
      for (let i = 0; i < 600; i++) g.tick()
    }
    assert.equal(g.f.winner, 0)
  }
})
test('fast swept collisions between steps', () => {
  for (const [ball, v, expected] of [
    [[0, 0.18, 0.2], [0, -100, 0], 'table'],
    [[0, 0.13, 0.16], [0, 0, -99], 'net'],
    [[0, 0.23, 1.24], [0, 0, 100], 'light'],
  ]) {
    const g = new Game('online'),
      hits = []
    g.emit = (e) => hits.push(e)
    g.f.phase = 'live'
    g.f.ball = ball
    g.last = 1
    g.bounces = 1
    g.v = v
    g.tick()
    assert.equal(hits[0], expected)
  }
})
test('serve bounces twice and stationary receiver can return it', () => {
  const g = new Game('online'),
    hits = []
  g.emit = (e) => hits.push(e)
  g.serve(0)
  for (let i = 0; i < 235; i++) g.tick()
  assert.deepEqual(hits.slice(0, 4), ['serve', 'table', 'table', 'light'])
})
test('bot can complete a match against idle human who flicks to serve', () => {
  const g = new Game()
  for (let i = 0; i < 100000 && g.f.winner < 0; i++) {
    g.serve(0)
    g.tick()
  }
  assert.notEqual(g.f.winner, -1)
})
test('ball machine continuously feeds', () => {
  const g = new Game('machine')
  for (let i = 0; i < 4200; i++) g.tick()
  assert.ok(g.f.feeds > 3)
  assert.deepEqual(g.f.score, [0, 0])
})

// Regression: early (pre-bounce) touch and long balls past the end line.
import { assistPose, HIT_RADIUS } from '../shared/game.ts'
function incoming(assist, z, padZ) {
  const g = new Game('bot', 3, 1)
  g.assist = assist
  g.f.phase = 'live'
  g.last = 1
  g.bounces = 0
  g.f.ball = [0, 0.25, z]
  g.v = [0, 0, 5]
  const me = { ...g.f.pads[0], x: 0, y: 0.25, z: padZ }
  g.raw[0] = { ...me }
  g.f.pads[0] = { ...me }
  g.previous[0] = { ...me }
  for (let i = 0; i < 60 && g.f.phase === 'live' && g.last === 1; i++) g.advance(1 / 240, [me])
  return g
}
test('early touch over the table counts as a return with assist on', () => {
  const g = incoming(true, 0.8, 1.1)
  assert.equal(g.last, 0)
  assert.equal(g.f.phase, 'live')
})
test('early touch over the table is obstruction with assist off', () => {
  const g = incoming(false, 0.8, 1.1)
  assert.equal(g.f.point, 1)
})
test('touching a long ball past the end line wins the point for the receiver', () => {
  const g = incoming(false, 1.38, 1.5)
  assert.equal(g.f.point, 0)
})
test('contact assist pulls paddle height to an approaching ball only', () => {
  const p = { ...g0(), y: 0.15, z: 1.36 }
  assert.ok(Math.abs(assistPose(p, [0, 0.35, 1.33], 0).y - 0.35) < 0.03)
  assert.equal(assistPose(p, [0, 0.35, -0.5], 0).y, 0.15)
  assert.ok(HIT_RADIUS > 0.13)
})
function g0() { return new Game().f.pads[0] }
