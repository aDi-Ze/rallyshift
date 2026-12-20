import { launch, tab, url } from './browser.mjs'
const browser = await launch()
try {
  const pc = await tab(browser)
  await pc.click('#solo')
  await pc.click('#bot')
  const address = new URL(await pc.getAttribute('#qr', 'title'))
  const phone = await tab(browser, address.pathname + address.hash)
  await phone.setViewportSize({ width: 390, height: 844 })
  async function calibrate() {
    await phone.evaluate(() => {
      for (const type of [DeviceMotionEvent, DeviceOrientationEvent])
        Object.defineProperty(type, 'requestPermission', { value: async () => 'granted' })
      window.power = 0
      setInterval(() => {
        dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta: 0, gamma: 0 }))
        dispatchEvent(
          new DeviceMotionEvent('devicemotion', { acceleration: { x: 0, y: window.power, z: 0 } }),
        )
      }, 16)
    })
    await phone.click('#action')
    await phone.waitForTimeout(175)
    await phone.click('#action')
    await pc.waitForSelector('#route')
    await pc.waitForFunction(() => !document.querySelector('#overlay').childElementCount)
  }
  await calibrate()
  await phone.screenshot({ path: '.test/phone.png' })
  await pc.waitForFunction(() => document.querySelector('#hint').textContent === 'Flick to serve')
  await phone.click('#guided')
  await pc.getByRole('heading', { name: 'Calibrating paddle' }).waitFor()
  await phone.click('#guided')
  await pc.waitForFunction(() => !document.querySelector('#overlay').childElementCount)
  await phone.waitForTimeout(350)
  await phone.evaluate(() => (window.power = 12))
  await pc.waitForFunction(() => document.querySelector('#hint').textContent !== 'Flick to serve')
  console.log('Phone served', await pc.locator('#route').textContent())
  await phone.reload()
  await pc.waitForSelector('#overlay #qr')
  await calibrate()
  console.log('Repaired and resumed')
} finally {
  await browser.close()
}
