import assert from 'node:assert/strict'
import { launch, tab } from './browser.mjs'
const browser = await launch()
try {
  const pc = await tab(browser)
  const failures = []
  pc.on('pageerror', (e) => failures.push(e.message))
  await pc.click('#how')
  await pc.click('#rules')
  assert.equal(await pc.locator('.laws li').count(), 7)
  await pc.screenshot({ path: '.test/laws.png' })
  await pc.click('#how')
  await pc.click('#back')
  await pc.click('#solo')
  await pc.click('#bot')
  await pc.click('.movement summary')
  await pc.screenshot({ path: '.test/setup.png' })
  const url = new URL(await pc.getAttribute('#qr', 'title'))
  const phone = await tab(browser, url.pathname + url.hash)
  phone.on('pageerror', (e) => failures.push(e.message))
  await phone.setViewportSize({ width: 375, height: 750 })
  phone.setDefaultTimeout(6000)
  await phone.evaluate(() => {
    for (const type of [DeviceMotionEvent, DeviceOrientationEvent])
      Object.defineProperty(type, 'requestPermission', { value: async () => 'granted' })
  })
  await phone.click('#action')
  await phone.click('#moves summary')
  await phone.screenshot({ path: '.test/movement.png' })
  await phone.click('#guided')
  await phone.evaluate(() => {
    // Only one orientation event per position, with no compass or gyro heading.
    setInterval(
      () => dispatchEvent(new DeviceMotionEvent('devicemotion', { acceleration: { x: 0, y: 0, z: 0 } })),
      50,
    )
  })
  const pose = (beta, gamma) =>
    phone.evaluate(
      ([beta, gamma]) =>
        dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: null, beta, gamma })),
      [beta, gamma],
    )
  const save = async (name, beta, gamma) => {
    await pose(beta, gamma)
    await phone.getByRole('button', { name, exact: true }).click()
  }
  await save('Set straight', 0, 0)
  await phone.click('#axis')
  await save('Set straight', 0, 0)
  await save('Save right', 0, 28)
  await save('Save left', 0, -26)
  await pose(-25, 0)
  await pc.waitForFunction(() => document.querySelector('#poseLabel')?.textContent.includes('Forward'))
  await pc.waitForFunction(() =>
    document.querySelector('#liveGuide output')?.textContent.includes('Tilt -25°'),
  )
  await pc.screenshot({ path: '.test/live.png' })
  await phone.click('#action')
  await save('Save back', 26, 0)
  await phone.getByText('Try your paddle').waitFor()
  await pose(0, 28)
  await pc.waitForFunction(() =>
    document.querySelector('#liveGuide output')?.textContent.includes('Turn 45°'),
  )
  await phone.screenshot({ path: '.test/test-paddle.png' })
  await save('Start playing', 0, 0)
  await pc.waitForSelector('#hud', { timeout: 60000 })
  assert.deepEqual(failures, [])
  console.log(
    'Movement guide, rules, sparse orientation, side tilt, manual save, both previews and game start passed',
  )
} finally {
  await browser.close()
}
