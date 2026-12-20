import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
export const url = process.env.TEST_URL || 'https://localhost:5173'
const local = 'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe'
export const launch = () =>
  chromium.launch({
    executablePath: process.env.BROWSER_PATH || (existsSync(local) ? local : undefined),
    args: ['--enable-unsafe-swiftshader', '--ignore-certificate-errors'],
  })
export async function tab(browser, path = '') {
  const page = await browser.newPage({ ignoreHTTPSErrors: true, viewport: { width: 1280, height: 720 } })
  page.on('pageerror', (e) => console.error('Page error', e))
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text())
  })
  await page.goto(url + path, { timeout: 90000 })
  return page
}
