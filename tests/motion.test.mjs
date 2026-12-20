import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Motion, packet, orientation } from '../shared/motion.ts'
import { Vector3 } from 'three'
test('36 byte calibrated paddle, swing debounce and stale packet rejection', () => {
  const m = new Motion(),
    q = orientation(20, 12, 3),
    a = new Vector3(2, 12, 2)
  const b = packet(q, a, 1, 1000)
  assert.equal(b.byteLength, 36)
  assert.ok(m.sample(b))
  const x = m.p.x
  assert.ok(x < -0.3 && m.p.y > 0.29 && m.p.z < 1.36)
  assert.ok(!m.sample(packet(q, a, 1, 990)))
  assert.equal(m.p.x, x)
  assert.ok(!m.sample(packet(q, a, 1, 1100)))
})
