import { launch, tab } from './browser.mjs'
import assert from 'node:assert/strict'
const browser = await launch()
try {
  for (const relay of [false, true]) {
    const pages = await Promise.all([tab(browser, '/controller/'), tab(browser, '/controller/')])
    for (const [i, p] of pages.entries()) {
      const code = i ? await pages[0].evaluate(() => window.match.code) : ''
      await p.evaluate(
        async ({ relay, code }) => {
          if (relay) window.RTCPeerConnection = undefined
          const { Match } = await import('/client/match.ts')
          const m = (window.match = new Match('online', code))
          m.usingMouse = true
          if (code) m.pointer.y = 0.53
          window.timer = setInterval(() => {
            m.step(0.12)
            if (m.frame.phase === 'serve' && m.frame.server === m.me) m.flick()
          }, 17)
        },
        { relay, code },
      )
    }
    await Promise.all(pages.map((p) => p.waitForFunction(() => window.match.active)))
    await pages[1].evaluate(() => (window.match.usingMouse = false))
    await pages[0].waitForFunction(() => !window.match.active)
    await pages[1].evaluate(() => (window.match.usingMouse = true))
    for (const p of pages)
      await p.waitForFunction(() => window.match.frame.winner !== -1, null, { timeout: 60000 })
    const scores = await Promise.all(
      pages.map((p) =>
        p.evaluate(() => [
          window.match.frame.games,
          window.match.frame.score,
          window.match.frame.winner,
          window.match.peer.state,
        ]),
      ),
    )
    console.log('Final score and transport', scores)
    assert.deepEqual(scores[0], scores[1])
    assert.ok(relay ? scores[0][3].includes('relay') : scores[0][3] === 'WebRTC')
    for (const p of pages) await p.close()
  }
} finally {
  await browser.close()
}
