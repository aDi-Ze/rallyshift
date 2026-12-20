import * as T from 'three'
import type { Cue } from '../shared/game'
export class Impact {
  flash = new T.PointLight(0xffbc63, 0, 0.52)
  ring = new T.Mesh(
    new T.RingGeometry(0.92, 1, 48),
    new T.MeshBasicMaterial({
      color: 0xffdc90,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  )
  sparks: T.Mesh[] = []
  trail: T.Mesh[] = []
  vectors: T.Vector3[] = []
  time = 0
  net = 0
  netX = 0
  kick = 0
  last = performance.now()
  constructor(s: T.Scene) {
    s.add(this.flash, this.ring)
    const g = new T.SphereGeometry(1, 8, 6)
    for (let i = 0; i < 24; i++) {
      const spark = new T.Mesh(g, new T.MeshBasicMaterial({ color: new T.Color(3, 1.65, 0.46) }))
      s.add(spark)
      this.sparks.push(spark)
      this.vectors.push(new T.Vector3())
      if (i < 9) {
        const tail = new T.Mesh(
          g,
          new T.MeshBasicMaterial({
            color: 0xffecd2,
            transparent: true,
            depthWrite: false,
            opacity: 0.42 * (1 - i / 9),
          }),
        )
        tail.scale.setScalar(0.017 * (1 - i / 10))
        s.add(tail)
        this.trail.push(tail)
      }
    }
  }
  trigger(kind: Cue, pos: number[]) {
    if (kind === 'net') {
      this.net = 1
      this.netX = pos[0]
    }
    if (!['light', 'medium', 'smash', 'serve'].includes(kind)) return
    this.time = 1
    if (kind === 'smash') this.kick = 1
    this.flash.position.fromArray(pos)
    this.flash.position.z += 0.08
    this.ring.position.fromArray(pos)
    this.ring.position.z += 0.068
    for (const [i, v] of this.vectors.entries()) {
      const a = Math.random() * Math.PI * 2
      v.set(Math.cos(a), Math.sin(a), Math.random() - 0.5).multiplyScalar(0.65 + Math.random() * 1.5)
      const m = this.sparks[i]
      m.position.copy(this.ring.position)
      m.rotation.z = a
    }
  }
  update(ball: T.Vector3, net: T.Mesh) {
    const now = performance.now(),
      dt = Math.min(0.05, (now - this.last) / 1000)
    this.last = now
    this.time = Math.max(0, this.time - dt * 4.7)
    this.kick = Math.max(0, this.kick - dt * 4)
    this.flash.intensity = 0.18 * this.time ** 3
    this.ring.material.opacity = this.time ** 2
    this.ring.scale.setScalar(0.03 + 0.17 * (1 - this.time))
    for (const [i, m] of this.sparks.entries()) {
      m.visible = this.time > 0
      if (m.visible) {
        this.vectors[i].y -= dt * 3
        m.position.addScaledVector(this.vectors[i], dt)
        m.scale.set(0.018, 0.0025, 0.0025).multiplyScalar(this.time)
      }
    }
    let prev = ball
    for (const m of this.trail) {
      m.visible = ball.distanceTo(m.position) < 0.8
      m.position.lerp(prev, m.visible ? 0.56 : 1)
      prev = m.position
    }
    const attr = net.geometry.attributes.position
    this.net = Math.max(0, this.net - dt * 2.8)
    for (let i = 0; i < attr.count; i++) {
      const x = attr.getX(i),
        y = attr.getY(i)
      attr.setZ(
        i,
        (1 - (y / 0.077) ** 2) *
          (0.0015 * Math.sin(x * 10 + now * 0.002) +
            this.net *
              0.055 *
              Math.sin(this.net * 16 - Math.abs(x - this.netX) * 9) *
              Math.exp(-Math.abs(x - this.netX) * 5)),
      )
    }
    attr.needsUpdate = true
  }
}
