import { launch, tab, url } from './browser.mjs'
import assert from 'node:assert/strict'
const browser = await launch()
try {
  const pc = await tab(browser, '/controller/')
  const hash = await pc.evaluate(async () => {
    const { Phone } = await import('/client/phone.ts')
    const phone = (window.phone = new Phone())
    phone.swing = () => (window.flick = true)
    await phone.qr(document.createElement('canvas'))
    return new URL(phone.url).hash
  })
  const phone = await tab(browser, '/controller/' + hash)
  await phone.evaluate(() => {
    for (const type of [DeviceMotionEvent, DeviceOrientationEvent])
      Object.defineProperty(type, 'requestPermission', { value: async () => 'granted' })
  })
  await phone.click('#action')
  await phone.evaluate(() => {
    window.angle = 0
    setInterval(() => {
      dispatchEvent(
        new DeviceOrientationEvent('deviceorientation', { alpha: window.angle, beta: 0, gamma: 0 }),
      )
      dispatchEvent(
        new DeviceMotionEvent('devicemotion', { acceleration: { x: 0, y: window.angle ? 10 : 0, z: 0 } }),
      )
    }, 16)
  })
  await phone.waitForTimeout(150)
  await phone.click('#action')
  await phone.evaluate(() => (window.angle = 20))
  await pc.waitForTimeout(900)
  console.log(
    await phone.locator('body').innerText(),
    await pc.evaluate(() => [window.phone.link.state, window.phone.ready, window.phone.motion.p]),
  )
  await pc.waitForFunction(() => window.phone.ready && window.flick && window.phone.motion.p.x < -0.33)
  await pc.waitForTimeout(1500)
  console.log(
    'Pair, calibrate and flick:',
    await pc.evaluate(() => [window.phone.link.state, window.phone.motion.p.x, window.phone.link.ping]),
  )
  assert.equal(await pc.evaluate(() => window.phone.link.state), 'WebRTC')
  await phone.close()
  await pc.waitForFunction(() => !window.phone.ready)
} finally {
  await browser.close()
}
