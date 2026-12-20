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
export function menu() {
  return (
    '<section class="home"><div class="hero"><h1>Rally<span>Shift</span></h1><div class="modes">' +
    action('solo', 'UserRound', 'Play Solo', true) +
    action('multi', 'UsersRound', 'Multiplayer') +
    '</div><div class="links"><button id="settings">' +
    icon('Settings2') +
    'Settings</button><i></i><button id="how">' +
    icon('CircleHelp') +
    'How to Play</button></div></div></section><footer>' +
    icon('Smartphone') +
    'Phone paddle <i></i>' +
    icon('Mouse') +
    'Mouse controls</footer>'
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
    [
      [
        'Smartphone',
        'Pair your paddle',
        'Scan the QR with your phone. Enable motion and calibrate with the screen up and top edge pointing at the PC.',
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
      '<div class="pair"><canvas id="qr" aria-label="Pair phone QR"></canvas><div><h3>Pair your phone</h3><p>Scan the QR on this screen. Tap <b>Enable Motion</b>, then <b>Calibrate</b>.</p><div class="chips"><span class="on">PC connected</span><span id="device">Phone pending</span>' +
      (online ? '<span id="opponent">Waiting for opponent</span>' : '') +
      '<span id="ready">Not ready</span></div></div></div><p id="notice"></p><button id="mouse" class="small wide">' +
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
