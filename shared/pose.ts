export const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n))
export const pose = () => ({
  x: 0,
  y: 0.23,
  z: 1.36,
  yaw: 0,
  pitch: 0,
  roll: 0,
  vx: 0,
  vy: 0,
  power: 0,
  left: false,
})
export type Pose = ReturnType<typeof pose>
export const mouse = (x: number, y: number): Pose => ({
  ...pose(),
  x: clamp((x - 0.5) * 2.15, -0.88, 0.88),
  y: clamp((1 - y) * 0.58, 0.095, 0.56),
  yaw: (0.5 - x) * 0.37,
})
