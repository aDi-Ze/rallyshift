import {
  createElement,
  UserRound,
  UsersRound,
  ArrowUpRight,
  ArrowRight,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  Settings2,
  CircleHelp,
  Smartphone,
  Mouse,
  ChevronLeft,
  Bot,
  Target,
  Copy,
  Check,
  Pause,
  Play,
  House,
  Wifi,
  RotateCcw,
  Monitor,
  Radio,
  Gamepad2,
  ScanLine,
  Link2,
} from 'lucide'
import type { Mode } from '../shared/game'
import { previewMarkup } from '../shared/preview'
const icons = {
  UserRound,
  UsersRound,
  ArrowUpRight,
  ArrowRight,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  Settings2,
  CircleHelp,
  Smartphone,
  Mouse,
  ChevronLeft,
  Bot,
  Target,
  Copy,
  Check,
  Pause,
  Play,
  House,
  Wifi,
  RotateCcw,
  Monitor,
  Radio,
  Gamepad2,
  ScanLine,
  Link2,
}
type Icon = keyof typeof icons
export const icon = (name: Icon) => createElement(icons[name]).outerHTML
export const el = (id: string) => document.getElementById(id)!
export const app = el('app')
export const options = {
  theme: ['Realistic', 'Neon / Holo'],
  quality: ['Low', 'Medium', 'High'],
  best: ['3 games', '5 games'],
  level: ['Easy', 'Normal', 'Hard'],
  debug: ['Off', 'On'],
}
export type Prefs = Record<keyof typeof options, number>
export const prefs: Prefs = {
  theme: 0,
  quality: 1,
  best: 0,
  level: 1,
  debug: 0,
  ...JSON.parse(localStorage.getItem('rs-controls') || '{}'),
}
export function choice(key: keyof Prefs, label: string) {
  return (
    '<div class="choice">' +
    label +
    '<div>' +
    options[key]
      .map(
        (v, i) =>
          '<button data-key="' +
          key +
          '" data-value="' +
          i +
          '" class="' +
          (i === prefs[key] ? 'selected' : '') +
          '">' +
          v +
          '</button>',
      )
      .join('') +
    '</div></div>'
  )
}
export const square = (id: string, name: Icon, label: string) =>
  '<button id="' +
  id +
  '" class="square" aria-label="' +
  label +
  '" title="' +
  label +
  '">' +
  icon(name) +
  '</button>'
export const action = (id: string, name: Icon, label: string, primary = false) =>
  '<button class="action ' +
  (primary ? 'primary' : '') +
  '" id="' +
  id +
  '">' +
  icon(name) +
  '<strong>' +
  label +
  '</strong>' +
  icon('ArrowRight') +
  '</button>'
export const panel = (title: string, body: string, back = 'back') =>
  '<section class="panel"><div class="heading">' +
  square(back, 'ChevronLeft', 'Back') +
  '<h2>' +
  title +
  '</h2></div>' +
  body +
  '</section>'
export const brand = '<div class="brand"><img src="/mark.svg" alt="">Table Tennis</div>'
const profile = 'https://github.com/Huzaifa23-cop'
const repo = profile + '/rallyshift'
const credits = `<div class="credits">
  <span>Created by <a href="${profile}" target="_blank" rel="noopener noreferrer">aDi_Ez</a></span>
  <i></i>
  <a href="${repo}" target="_blank" rel="noopener noreferrer">GitHub ${icon('ArrowUpRight')}</a>
  <a href="${repo}/issues/new" target="_blank" rel="noopener noreferrer">Report issue ${icon('ArrowUpRight')}</a>
</div>`
export function menu() {
  return (
    '<section class="home"><div class="hero"><h1>Rally<span>Shift</span></h1><div class="modes">' +
    action('solo', 'UserRound', 'Play Solo', true) +
    action('multi', 'UsersRound', 'Multiplayer') +
    '</div><div class="links"><button id="settings">' +
    icon('Settings2') +
    'Settings</button><i></i><button id="how">' +
    icon('CircleHelp') +
    'How to Play</button></div></div></section><footer><div class="inputs">' +
    icon('Smartphone') +
    'Phone paddle <i></i>' +
    icon('Mouse') +
    'Mouse controls</div>' +
    credits +
    '</footer>'
  )
}
export const modes: Record<Mode, string> = {
  bot: 'Practice vs AI',
  machine: 'Ball machine',
  online: 'Multiplayer',
}
export function solo() {
  return panel(
    'Play Solo',
    action('bot', 'Bot', 'Practice vs AI', true) +
      action('machine', 'Target', 'Ball Machine') +
      choice('level', 'Bot difficulty') +
      choice('best', 'Best of'),
  )
}
export function multiplayer() {
  return panel(
    'Multiplayer',
    action('create', 'UsersRound', 'Create Room', true) +
      '<form id="join"><label for="code">Join an existing room</label><div class="line"><input id="code" placeholder="Room code" minlength="6" maxlength="6" required autocomplete="off" pattern="[A-Za-z2-9]{6}"><button class="primary small">Join ' +
      icon('ArrowRight') +
      '</button></div></form>' +
      choice('best', 'Best of'),
  )
}
export function settings() {
  return panel(
    'Settings',
    choice('theme', 'Table theme') +
      choice('quality', 'Graphics') +
      choice('best', 'Best of') +
      choice('level', 'Bot difficulty') +
      choice('debug', 'FPS counter'),
  )
}
export function help() {
  return panel(
    'How to Play',
    '<button class="small wide" id="rules">' +
      icon('Target') +
      'ITTF rules · 7 sections ' +
      icon('ArrowRight') +
      '</button><h3 class="guideHeading">Movement guide</h3>' +
      [
        [
          'Smartphone',
          'Pair your paddle',
          'Scan the QR. Enable motion, hold the phone screen up and point the top edge at your PC. Choose quick or 5-point calibration.',
        ],
        [
          'ArrowRight',
          'Slide across 30 cm',
          'Start in the middle. Slide about 15 cm either way, stopping briefly at each end. The phone estimates travel. Recalibrate at center if it drifts.',
        ],
        [
          'RotateCcw',
          'Change the paddle angle',
          'Turn to aim. Lower the top edge to close the face for a low drive or raise it to lift the return. Use the live preview to practice.',
        ],
        [
          'Gamepad2',
          'Serve and return',
          'Hold firmly. Turn left or right to aim, tilt up to lift and flick forward to serve. Move into the path of the ball after one bounce.',
        ],
        [
          'Mouse',
          'Try with a mouse',
          'Move to position the paddle. Click to serve or add power. Press Esc to pause.',
        ],
        [
          'Target',
          'Win the match',
          'First to 11, ahead by two. Switch serve every two points, then every point at deuce. Win two or three games to take the match.',
        ],
      ]
        .map(
          ([i, t, d]) =>
            '<article>' + icon(i as Icon) + '<div><b>' + t + '</b><p>' + d + '</p></div></article>',
        )
        .join(''),
  )
}
export function rules() {
  const laws = [
    [
      'Table and net',
      'The playing surface measures 2.74 m × 1.525 m, 76 cm above the floor. The top edge counts. The vertical side does not. The net is 15.25 cm high. Its posts extend 15.25 cm outside the sidelines.',
    ],
    [
      'Legal service',
      'Rest the ball on a still, open palm. Toss it almost vertically at least 16 cm without spin. Keep it visible, above the surface and behind your end line until contact. Clear your free arm and hit on the descent. Bounce on your side first, then theirs.',
    ],
    [
      'Scoring',
      'Reach 11 with a two-point lead. At 10–10, continue until someone leads by two. A match uses the best of an odd number of games.',
    ],
    [
      'Serving order',
      'Change server every two points, then every point from 10–10. Whoever serves first receives first next game.',
    ],
    [
      'Doubles',
      'Serve diagonally between the right half-courts. The center line counts as right. Alternate strictly in this order — server, receiver, server’s partner, receiver’s partner. Repeat. Wheelchair exceptions apply.',
    ],
    [
      'Let or point',
      'Replay an otherwise legal net serve or a serve to an unready receiver who makes no attempt. A net clip during play stays live if the return lands. A bad serve, failed return, obstruction or out-of-order doubles hit costs a point.',
    ],
    [
      'Expedite',
      'After 10 minutes of play, introduce expedite only below 18 combined points. Both sides may request it earlier under the same limit. At 9–8 it applies. At 9–9 it cannot start. Once active, it lasts the match. Alternate serves every point. The receiving side wins the rally on its 13th legal return.',
    ],
  ]
  return panel(
    'ITTF rules',
    '<p>Official table tennis reference. Rallyshift plays singles with a simulated serve. Doubles and expedite are covered here for reference.</p><ol class="laws">' +
      laws.map(([title, body]) => '<li><h3>' + title + '</h3><p>' + body + '</p></li>').join('') +
      '</ol><a class="lawSource" target="_blank" rel="noopener" href="https://db.ittf.com/sites/default/files/public/2026-02/2026_Statutes_v1_consolidated_clean.pdf#page=39">2026 ITTF Statutes · Chapter 2 ↗</a>',
    'how',
  )
}
export function lobby(mode: Mode, code: string, share: string, guest: boolean) {
  const online = mode === 'online'
  const invite = online
    ? '<div class="invite"><div><small>Room code</small><b>' +
      code +
      '</b></div><button class="small" id="copy">' +
      icon('Copy') +
      'Copy link</button></div><input id="share" readonly value="' +
      share +
      '">'
    : ''
  return panel(
    guest ? 'Join room' : modes[mode],
    invite +
      '<div id="liveGuide" hidden><h3 id="poseLabel"></h3>' +
      previewMarkup +
      '<p>Follow the steps on your phone. Hold each pose or tap Save. Finish with Start playing.</p></div>' +
      '<div class="pair"><canvas id="qr" aria-label="Pair phone QR"></canvas><div><h3>Pair your phone</h3><p>Scan the QR and enable motion. Choose Calibrate or 5-point calibration.</p><div class="chips"><span class="on">PC connected</span><span id="device">Phone pending</span>' +
      (online ? '<span id="opponent">Waiting for opponent</span>' : '') +
      '<span id="ready">Not ready</span></div></div></div><p id="notice"></p><details class="movement"><summary>Movement guide · 30 cm sweep</summary><p>Start screen up, top edge toward your PC. Slide about 15 cm left or right. Stop briefly before reversing. Turn to aim, tilt down to drive or up to lift. Flick forward to serve. Recalibrate to reset drift.</p></details><button id="mouse" class="small wide">' +
      icon('Mouse') +
      'Play with mouse</button>',
    'leave',
  )
}
export function hud() {
  return (
    '<div id="hud"><div class="scoreboard"><div><small id="myName">You</small><b id="a"></b></div><div class="middle"><span id="sets"></span><small>Games</small></div><div><b id="b"></b><small id="theirName"></small></div></div><div class="badge" id="rally"></div><div class="badge" id="connection">' +
    icon('Wifi') +
    '<span id="route"></span></div>' +
    square('pause', 'Pause', 'Pause') +
    '<div id="hint"></div><small id="fps"></small></div><div id="overlay"></div>'
  )
}
export const restart = (title: string, online: boolean) =>
  panel(
    title,
    (online ? '' : action('again', 'RotateCcw', 'Play Again', true)) +
      action('home', 'House', 'Main Menu'),
    'leave',
  )
export const pausePanel = () =>
  panel(
    'Paused',
    action('resume', 'Play', 'Resume', true) + action('home', 'House', 'Main Menu'),
    'unpause',
  )
