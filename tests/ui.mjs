import { launch, tab } from './browser.mjs'
const b = await launch()
try {
  const p = await tab(b)
  p.setDefaultTimeout(45000)
  const shot = async (name) => {
    await p.waitForTimeout(650)
    await p.screenshot({ path: '.test/' + name + '.png' })
  }
  await p.evaluate(() => document.fonts.ready)
  await shot('menu')
  if (process.env.HIGH) {
    await p.click('#settings')
    await p.getByText('High', { exact: true }).click()
    if (process.env.NEON) await p.getByText('Neon / Holo').click()
    await p.click('#back')
  }
  await p.click('#solo')
  await p.click('#bot')
  await shot('pair')
  await p.click('#mouse')
  await p.waitForSelector('#hud')
  await p.mouse.move(670, 415)
  await shot('game')
  await p.mouse.click(670, 415)
  await p.waitForFunction(
    () =>
      document.querySelector('#hint')?.textContent !== 'CLICK TO SERVE' &&
      document.querySelector('#hint')?.textContent !== 'Click to serve',
  )
  await p.keyboard.press('Escape')
  await p.click('#home')
  await p.click('#multi')
  await p.click('#create')
  await shot('online')
  console.log(await p.locator('#share').inputValue())
} finally {
  await b.close()
}
