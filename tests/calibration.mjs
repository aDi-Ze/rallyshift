import assert from 'node:assert/strict'
import { launch, tab } from './browser.mjs'
const browser = await launch()
try {
  const pc = await tab(browser, '/controller/')
  const hash = await pc.evaluate(async () => {
    const { Phone } = await import('/client/phone.ts')
    const p = (window.pc = new Phone())
    window.shots = 0
    p.swing = () => window.shots++
    return new URL(p.url).hash
  })
  const phone = await tab(browser, '/controller/' + hash)
  await phone.setViewportSize({ width: 390, height: 844 })
  await phone.evaluate(() => {
    for (const type of [DeviceMotionEvent, DeviceOrientationEvent])
      Object.defineProperty(type, 'requestPermission', { value: async () => 'granted' })
    window.pose = [15, 0, 0]
    setInterval(() => {
      const [alpha, beta, rate] = window.pose
      dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha, beta, gamma: 0 }))
      dispatchEvent(
        new DeviceMotionEvent('devicemotion', {
          acceleration: { x: 0, y: 0, z: 0 },
          rotationRate: { alpha: 0, beta: rate, gamma: 0 },
        }),
      )
    }, 16)
  })
  const move = async (...p) => phone.evaluate((pos) => (window.pose = pos), p)
  const expectTitle = async (title) =>
    phone.waitForFunction((title) => document.querySelector('#title').innerText === title, title, {
      timeout: 10000,
    })
  await phone.click('#action')
  await phone.click('#guided')
  await phone.click('#action', { timeout: 10000 })
  await expectTitle('Turn right 90°')
  await move(105, 0, -300)
  await phone.waitForTimeout(750)
  assert.equal(await phone.locator('#title').innerText(), 'Turn right 90°')
  assert.equal(await pc.evaluate(() => window.pc.ready || window.shots > 0), false)
  await phone.screenshot({ path: '.test/guided.png' })
  await move(290, 0)
  await expectTitle('Turn left 90°')
  await move(109, 0)
  await expectTitle('Tilt forward 45°')
  await move(15, -44)
  await expectTitle('Tilt back 45°')
  await move(15, 46)
  await expectTitle('Try your paddle')
  await move(15, 0)
  await phone.click('#action', { timeout: 5000 })
  await expectTitle('Paddle ready')
  await pc.waitForFunction(() => window.pc.ready)
  assert.equal(await pc.evaluate(() => window.shots), 0)
  await move(332.5, 0)
  await pc.waitForFunction(() => Math.abs(window.pc.motion.p.x - 0.445) < 0.004)
  await phone.waitForTimeout(320)
  await move(15, -12, -325)
  await pc.waitForFunction(() => window.shots === 1)
  await move(15, 0)
  await phone.click('#guided')
  await pc.waitForFunction(() => window.pc.checking && !window.pc.ready)
  await phone.click('#guided')
  await pc.waitForFunction(() => window.pc.ready)
  await move(62, 0)
  await pc.waitForFunction(() => Math.abs(window.pc.motion.p.x + 0.445) < 0.004)
  console.log(
    'Confirmed guided calibration, PC acknowledgement, wrist serve, cancel and profile retention',
  )
} finally {
  await browser.close()
}
