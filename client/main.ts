import './style.css'
import * as ui from './ui'
import { previewMarkup, updatePreview } from '../shared/preview'
import { Match, roomPath } from './match'
import { Sound } from './audio'
import type { Play } from './play'
import { Game, type Mode } from '../shared/game'
const { el, app, prefs, icon } = ui
const sound = new Sound()
sound.muted = localStorage.getItem('rs-muted') === 'yes'
let match: Match | undefined,
  play: Play | undefined,
  screen = '',
  loading = false,
  previous = performance.now(),
  fps = 0,
  frames = 0,
  clock = previous
document.body.insertAdjacentHTML(
  'afterbegin',
  '<header>' +
    ui.brand +
    '<nav>' +
    ui.square('mute', sound.muted ? 'VolumeX' : 'Volume2', 'Toggle sound') +
    ui.square('expand', 'Maximize', 'Toggle fullscreen') +
    '</nav></header>',
)
const render = (name: string, html: string) => {
  screen = name
  app.innerHTML = html
}
function home() {
  match?.close()
  match = undefined
  play?.court.dispose()
  play = undefined
  loading = false
  document.body.className = ''
  if (location.pathname !== '/') history.replaceState({}, '', '/')
  render('main', ui.menu())
}
function start(mode: Mode, code = '') {
  match?.close()
  const m = (match = new Match(mode, code, prefs.best ? 5 : 3, prefs.level))
  render('lobby', ui.lobby(mode, m.code, m.share, !!code))
  m.phone.qr(el('qr') as HTMLCanvasElement)
  // Preload while the player pairs.
  void import('./play')
}
async function enter(m: Match) {
  loading = true
  try {
    const { Play } = await import('./play')
    if (match !== m) return
    play = new Play(m, sound, !!prefs.theme, prefs.quality)
    document.body.className = 'playing'
    render('game', ui.hud())
    play.draw(performance.now())
    previous = performance.now()
  } catch (e) {
    console.error(e)
    render(
      'error',
      ui.panel(
        'Court unavailable',
        '<p>WebGL 2 could not start. Enable hardware acceleration or try a different browser.</p>',
        'leave',
      ),
    )
  }
}
function status(m: Match) {
  const online = !!m.peer
  const pair = app.querySelector<HTMLElement>('.pair')!
  pair.style.display = m.phone.checking ? 'none' : ''
  el('liveGuide').hidden = !m.phone.checking
  if (m.phone.checking) drawPreview(m)
  function chip(id: string, on: boolean, title: string) {
    el(id).classList.toggle('on', on)
    el(id).textContent = title
  }
  chip(
    'device',
    m.phone.ready,
    m.phone.ready
      ? 'Phone connected'
      : m.phone.checking
        ? 'Calibrating paddle'
        : m.phone.link.joined
          ? 'Calibrate phone'
          : 'Phone pending',
  )
  if (online)
    chip('opponent', !!m.peer?.joined, m.peer?.joined ? 'Opponent joined' : 'Waiting for opponent')
  chip('ready', m.ready, m.ready ? 'Ready' : 'Not ready')
  if (el('mouse').dataset.mouse !== String(m.usingMouse)) {
    el('mouse').dataset.mouse = String(m.usingMouse)
    el('mouse').innerHTML =
      icon(m.usingMouse ? 'Smartphone' : 'Mouse') + (m.usingMouse ? 'Switch to phone' : 'Play with mouse')
  }
  const network = m.phone.link.state.includes('relay')
    ? m.phone.link.state
    : m.peer?.state || m.phone.link.state
  el('notice').textContent =
    network.includes('relay') ||
    ['Reconnecting', 'Seat already taken', 'Replaced', 'Disconnected'].includes(network)
      ? network
      : m.ready && !m.other
        ? 'Waiting for the other player to get ready…'
        : m.me && !m.peer?.joined
          ? 'Waiting for the host. Check the room code if this takes a while.'
          : ''
}
function drawPreview(m: Match) {
  const node = app.querySelector<HTMLElement>('.paddle-preview')!
  node.hidden = false
  updatePreview(node, m.phone.preview, m.phone.slide)
  put(
    'poseLabel',
    [
      '1 / 5   ·   Set straight',
      '2 / 5   ·   Right',
      '3 / 5   ·   Left',
      '4 / 5   ·   Forward',
      '5 / 5   ·   Back',
      'Test your paddle',
    ][m.phone.step],
  )
}
const put = (id: string, s: string | number) => {
  const node = el(id)
  if (node.textContent !== String(s)) node.textContent = String(s)
}
function hud(m: Match, p: Play) {
  const f = m.frame,
    a = m.me,
    b = 1 - a
  put('a', f.score[a])
  put('b', f.score[b])
  put('sets', f.games[a] + ' – ' + f.games[b])
  put('theirName', m.peer ? 'Rival' : m.game.mode === 'bot' ? 'Bot' : 'Feed')
  el('myName').classList.toggle('serving', f.server === a)
  el('theirName').classList.toggle('serving', f.server === b)
  put('rally', m.game.mode === 'machine' ? f.returns + ' / ' + f.feeds + ' returns' : 'Rally  ' + f.rally)
  const route = m.peer || (!m.usingMouse ? m.phone.link : undefined)
  put(
    'route',
    (m.usingMouse ? 'Mouse' : 'Paddle connected') +
      (route ? ' · ' + route.ping + ' ms' + (route.state.includes('relay') ? ' · Relay' : '') : ''),
  )
  if (prefs.debug) put('fps', fps + ' FPS')
  const opponent = m.peer ? 'Opponent' : 'Bot'
  const hint =
    f.phase === 'serve'
      ? f.server === a
        ? m.usingMouse
          ? 'Click to serve'
          : 'Flick to serve'
        : m.game.mode === 'machine'
          ? 'Get ready'
          : opponent + ' serves'
      : f.phase === 'let'
        ? 'Let • Serve again'
        : f.phase === 'live'
          ? ''
          : f.phase === 'over'
            ? 'Match point replay'
            : m.game.mode === 'machine'
              ? f.point === a
                ? 'Returned'
                : 'Missed'
              : (f.point === a ? 'You win ' : opponent + ' wins ') +
                (f.phase === 'game' ? 'the game' : 'the point')
  put('hint', hint)
  const overlay = el('overlay')
  const state = m.paused
    ? 'pause'
    : !m.ready && m.phone.checking
      ? 'calibration'
      : !m.ready
        ? 'lost'
        : m.remotePause
          ? 'otherPause'
          : !m.other
            ? 'wait'
            : f.phase === 'over' && !p.replaying
              ? 'end'
              : ''
  if (overlay.dataset.state === state) {
    if (state === 'calibration') drawPreview(m)
    return
  }
  overlay.dataset.state = state
  if (state === 'calibration') {
    overlay.innerHTML = ui.panel(
      'Calibrating paddle',
      '<p>Match paused. Follow the positions on your phone to resume.</p><h3 id="poseLabel"></h3>' +
        previewMarkup,
      'leave',
    )
  } else if (state === 'lost') {
    overlay.innerHTML = ui.panel(
      'Phone disconnected',
      '<div class="pair"><canvas id="qr"></canvas><p>Match paused. Return to the phone tab or rescan and calibrate to resume.</p></div><button class="small wide" id="mouse">Switch to mouse</button>',
      'leave',
    )
    m.phone.qr(el('qr') as HTMLCanvasElement)
  } else if (state === 'pause') overlay.innerHTML = ui.pausePanel()
  else if (state === 'wait' || state === 'otherPause')
    overlay.innerHTML = ui.panel(
      'Match paused',
      '<p>' +
        (m.remotePause ? 'Your opponent paused.' : 'Waiting for your opponent to reconnect.') +
        '</p>' +
        ui.action('home', 'House', 'Main Menu'),
      'leave',
    )
  else if (state === 'end')
    overlay.innerHTML = ui.restart(
      (f.winner === a ? 'Victory' : 'Defeat') + ' • ' + f.games[a] + ' – ' + f.games[b],
      !!m.peer,
    )
  else overlay.innerHTML = ''
}
function frame(t: number) {
  const dt = Math.max(0, (t - previous) * 0.001)
  previous = t
  frames++
  if (t - clock >= 1000) {
    fps = Math.round((frames * 1000) / (t - clock))
    clock = t
    frames = 0
  }
  const m = match
  if (m && screen !== 'error') {
    m.step(dt, t)
    if (!play) {
      status(m)
      if (m.active && !loading) void enter(m)
    } else {
      if (m.active) {
        play.court.adapt(dt)
        play.draw(t)
      }
      hud(m, play)
    }
  }
  requestAnimationFrame(frame)
}
document.addEventListener('click', async (e) => {
  const button = (e.target as HTMLElement).closest('button')
  if (!button) return
  sound.unlock()
  sound.play('click')
  const id = button.id
  if (button.dataset.key) {
    prefs[button.dataset.key as keyof ui.Prefs] = Number(button.dataset.value)
    localStorage.setItem('rs-controls', JSON.stringify(prefs))
    for (const b of button.parentElement!.children) b.classList.toggle('selected', b === button)
    return
  }
  switch (id) {
    case 'solo':
      render(id, ui.solo())
      break
    case 'multi':
      render(id, ui.multiplayer())
      break
    case 'bot':
    case 'machine':
      start(id)
      break
    case 'create':
      start('online')
      break
    case 'settings':
      render(id, ui.settings())
      break
    case 'how':
      render(id, ui.help())
      break
    case 'rules':
      render(id, ui.rules())
      break
    case 'leave':
    case 'back':
    case 'home':
      home()
      break
    case 'mute':
      sound.mute(!sound.muted)
      localStorage.setItem('rs-muted', sound.muted ? 'yes' : 'no')
      button.innerHTML = icon(sound.muted ? 'VolumeX' : 'Volume2')
      break
    case 'expand':
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
      break
    case 'mouse':
      if (match) match.usingMouse = !match.usingMouse
      break
    case 'copy':
      try {
        await navigator.clipboard.writeText(match!.share)
        button.innerHTML = icon('Check') + 'Copied'
      } catch {
        ;(el('share') as HTMLInputElement).select()
        button.textContent = 'Press Ctrl+C'
      }
      break
    case 'resume':
    case 'pause':
    case 'unpause':
      if (match) match.paused = id === 'pause'
      break
    case 'again':
      if (match && play) {
        match.game = new Game(match.game.mode, match.game.best, match.game.level)
        match.frame = match.game.f
        play.replay.history = []
        play.replay.start = 0
        match.game.emit = (...args) => match!.output(...args)
      }
      break
  }
})
document.addEventListener('submit', (e) => {
  e.preventDefault()
  const code = (el('code') as HTMLInputElement).value.trim().toUpperCase()
  if (/^[A-Z2-9]{6}$/.test(code)) start('online', code)
})
document.onfullscreenchange = () =>
  (el('expand').innerHTML = icon(document.fullscreenElement ? 'Minimize' : 'Maximize'))
onpointermove = (e) => play?.move(e.clientX / innerWidth, e.clientY / innerHeight)
onpointerdown = (e) => {
  if (play && match?.usingMouse && match.active && e.target === play.court.renderer.domElement) {
    match.pointer.power = 1
    match.flick()
  }
}
onkeydown = (e) => {
  if (e.key === 'Escape') {
    if (play && match) match.paused = !match.paused
    else home()
  }
  if (e.code === 'Space' && match?.usingMouse && play) {
    e.preventDefault()
    match.flick()
  }
}
document.onvisibilitychange = () => {
  if (document.hidden && match && play) match.paused = true
}
if (roomPath()) start('online', roomPath())
else home()
requestAnimationFrame(frame)
