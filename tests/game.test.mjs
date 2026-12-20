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
