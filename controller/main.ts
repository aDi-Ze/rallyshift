import './style.css'
import { Quaternion } from 'three/src/math/Quaternion.js'
import { Vector3 } from 'three/src/math/Vector3.js'
import { Link } from '../shared/link'
import { orientation, packet } from '../shared/motion'
const el = (id: string) => document.getElementById(id)!
const input = (id: string) => el(id) as HTMLInputElement
const help = el('help'),
  action = el('action')
const key = location.hash.slice(1)
let enabled = false,
  playing = false,
  latest: Quaternion | undefined,
  offset = new Quaternion(),
  acc = new Vector3(),
  count = 0,
  hz = 0,
  stamp = 0,
  motionStamp = 0,
  lock: WakeLockSentinel | undefined
let audio: AudioContext | undefined
const link = isSecureContext && /^[a-f0-9-]{36}$/.test(key) ? new Link('phone-' + key, 1) : undefined
if (!link) {
  help.textContent = isSecureContext
    ? 'Scan a fresh paddle QR code on the PC.'
    : 'HTTPS required. Trust the local certificate and scan again.'
  action.hidden = true
}
function status() {
  if (!link) return
  el('link').textContent = link.joined ? 'Connected · ' + link.ping + ' ms' : link.state
  el('info').textContent =
    link.state +
    ' · ' +
    hz +
    ' Hz' +
    (enabled && hz < 30 ? ' · Low sensor rate' : '') +
    (lock && !lock.released ? ' · Awake' : '')
}
async function wake() {
  try {
    lock = await navigator.wakeLock?.request('screen')
  } catch {}
}
document.onvisibilitychange = () => {
  if (!document.hidden && enabled) wake()
}
addEventListener('deviceorientation', (e) => {
  if (!enabled || e.beta === null || e.gamma === null) return
  latest = orientation(e.alpha ?? 0, e.beta, e.gamma)
  count++
  stamp = performance.now()
})
const gravity = new Vector3()
addEventListener('devicemotion', (e) => {
  if (!enabled) return
  const a = e.acceleration?.x != null ? e.acceleration : e.accelerationIncludingGravity
  if (a?.x == null) return
  acc.set(a.x, a.y ?? 0, a.z ?? 0)
  if (a !== e.acceleration) {
    if (!motionStamp) gravity.copy(acc)
    gravity.lerp(acc, 0.1)
    acc.sub(gravity)
  }
  motionStamp = performance.now()
})
action.onclick = async () => {
  if (!enabled) {
    if (!window.DeviceOrientationEvent || !window.DeviceMotionEvent) {
      help.textContent = 'No gyroscope or motion API found. Try a sensor-equipped phone or mouse play.'
      return
    }
    try {
      audio ??= new AudioContext()
      void audio.resume()
      const results = await Promise.all(
        [DeviceOrientationEvent, DeviceMotionEvent].map((c: any) => c.requestPermission?.() ?? 'granted'),
      )
      if (results.some((s) => s !== 'granted')) throw Error()
    } catch {
      help.textContent = 'Motion permission denied. Allow motion in browser settings and reload.'
      return
    }
    enabled = true
    wake()
    el('title').textContent = 'Point at the screen'
    help.textContent =
      'Hold your phone like a paddle, screen up, top edge toward the PC. Keep a firm grip.'
    action.textContent = 'Calibrate'
    return
  }
  if (!latest || !motionStamp) {
    help.textContent = 'No gyroscope or acceleration data yet. Check motion access and move your phone.'
    return
  }
  offset.copy(latest).invert()
  playing = true
  document.body.className = 'playing'
  el('title').textContent = 'Paddle ready'
  help.textContent = 'Turn to aim, tilt to lift, flick to serve.'
  action.textContent = 'Recalibrate'
  link?.send({ ready: true })
}
setInterval(() => {
  if (!playing || !latest || !link?.joined) return
  const now = performance.now()
  if (now - stamp > 1600 || now - motionStamp > 1600) {
    help.textContent = 'Sensors stopped. Bring this tab forward and recalibrate.'
    return
  }
  link.send(
    packet(
      offset.clone().multiply(latest),
      now - motionStamp < 100 ? acc : new Vector3(),
      Number(input('gain').value) * (input('left').checked ? -1 : 1),
    ),
  )
}, 1000 / 75)
setInterval(() => {
  hz = count
  count = 0
  status()
}, 1000)
if (link) link.onchange = status
const patterns: Record<string, number[]> = {
  light: [12],
  medium: [23],
  smash: [42, 22, 24],
  net: [9, 12, 9],
  miss: [65, 45, 65],
  serve: [16],
}
if (link)
  link.ondata = (m) => {
    const pattern = patterns[m?.cue]
    if (!pattern || !input('haptics').checked) return
    if (navigator.vibrate?.(pattern)) return
    document.body.classList.add('flash')
    setTimeout(() => document.body.classList.remove('flash'), 95)
    if (!audio) return
    const o = audio.createOscillator(),
      g = audio.createGain(),
      t = audio.currentTime
    o.frequency.value = m.cue === 'miss' ? 190 : m.cue === 'smash' ? 1100 : 640
    g.gain.setValueAtTime(0.24, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.085)
    o.connect(g).connect(audio.destination)
    o.start()
    o.stop(t + 0.09)
  }
