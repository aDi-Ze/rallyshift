import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Replay } from '../client/replay.ts'
import { Game } from '../shared/game.ts'
test('winning point is buffered, slowed down and then releases camera', () => {
  const replay = new Replay(),
    f = new Game().f
  f.phase = 'live'
  for (let i = 0; i < 180; i++) {
    f.ball[0] = i / 180
    replay.record(i * 16, f)
  }
  f.phase = 'over'
  replay.record(2900, f)
  assert.ok(replay.view(3900).ball[0] < 0.7)
  assert.equal(replay.view(8200), undefined)
})
