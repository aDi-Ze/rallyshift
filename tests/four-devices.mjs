import { launch } from './browser.mjs'
import assert from 'node:assert/strict'

const browser = await launch()
try {
  async function pc(url) {
    const page = await browser.newPage({ ignoreHTTPSErrors: true, viewport: { width: 900, height: 580 } })
    page.on('pageerror', console.error)
    await page.addInitScript(() => localStorage.setItem('rs-controls', JSON.stringify({ quality: 0 })))
    await page.goto(url)
    return page
  }
  const host = await pc('https://localhost:5173/')
  await host.click('#multi')
  await host.click('#create')
  const link = await host.inputValue('#share')
  const guest = await pc(link)
  const pcs = [host, guest]
  const codes = await Promise.all(pcs.map((page) => page.getAttribute('#qr', 'title')))
  assert.notEqual(codes[0], codes[1])
  const phones = await Promise.all(
    codes.map(async (address) => {
      const page = await browser.newPage({
        ignoreHTTPSErrors: true,
        viewport: { width: 390, height: 820 },
      })
      await page.goto(address)
      await page.evaluate(() => {
        for (const type of [DeviceMotionEvent, DeviceOrientationEvent])
          Object.defineProperty(type, 'requestPermission', { value: async () => 'granted' })
        window.swing = 0
        setInterval(() => {
          dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta: 0, gamma: 0 }))
          dispatchEvent(
            new DeviceMotionEvent('devicemotion', { acceleration: { x: 0, y: window.swing, z: 0 } }),
          )
        }, 15)
      })
      await page.click('#action')
      await page.waitForTimeout(170)
      await page.click('#action')
      return page
    }),
  )
  await Promise.all(pcs.map((p) => p.waitForSelector('#hud', { timeout: 60000 })))
  console.log(await Promise.all(pcs.map((p) => p.locator('#route').innerText())))
  await host.waitForFunction(() => document.querySelector('#hint').textContent === 'Flick to serve')
  await phones[0].evaluate(() => (window.swing = 10))
  await host.waitForFunction(() => document.querySelector('#hint').textContent !== 'Flick to serve')
  await phones[0].evaluate(() => (window.swing = 0))
  await Promise.all(
    pcs.map((p) =>
      p.waitForFunction(
        () =>
          Number(document.querySelector('#a').textContent) +
            Number(document.querySelector('#b').textContent) >
          0,
      ),
    ),
  )
  const points = await Promise.all(
    pcs.map((p) => p.evaluate(() => ['a', 'b'].map((id) => document.getElementById(id).textContent))),
  )
  assert.deepEqual(points[0], points[1].slice().reverse())
  console.log('Room URL, two distinct phone links, service and synchronized point:', points)
} finally {
  await browser.close()
}
