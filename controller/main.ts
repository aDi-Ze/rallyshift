import './style.css'
import { Quaternion } from 'three/src/math/Quaternion.js'
import { Vector3 } from 'three/src/math/Vector3.js'
import { Link } from '../shared/link'
import { orientation, packet, guidedPacket, type Spans } from '../shared/motion'
import { Calibration, steps } from './calibration'
const el = (id: string) => document.getElementById(id)!
const input = (id: string) => el(id) as HTMLInputElement
const help = el('help'),
  action = el('action') as HTMLButtonElement,
  guided = el('guided') as HTMLButtonElement
let guide: Calibration | undefined, spans: Spans | undefined
let yawRate = 0,
  pitchRate = 0,
  hasHeading = false,
  nextId = 1,
  mutedUntil = 0
const zero = new Vector3()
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
  hasHeading = e.alpha != null && Number.isFinite(e.alpha)
  latest = orientation(e.alpha ?? 0, e.beta, e.gamma)
  count++
  stamp = performance.now()
  if (hasHeading) guide?.observe(latest, stamp)
})
const gravity = new Vector3()
addEventListener('devicemotion', (e) => {
  if (!enabled) return
  const a = e.acceleration?.x != null ? e.acceleration : e.accelerationIncludingGravity
  if (a?.x == null) return
  yawRate = e.rotationRate?.alpha ?? 0
  pitchRate = e.rotationRate?.beta ?? 0
  acc.set(a.x, a.y ?? 0, a.z ?? 0)
  if (a !== e.acceleration) {
    if (!motionStamp) gravity.copy(acc)
    gravity.lerp(acc, 0.1)
    acc.sub(gravity)
  }
  motionStamp = performance.now()
})

function normalView() {
  document.body.className = playing ? 'playing' : ''
  el('progress').hidden = el('tracking').hidden = true
  el('face').textContent = '↟'
  el('title').textContent = playing ? 'Paddle ready' : 'Point at the screen'
  help.textContent = playing
    ? (spans ? '5 positions verified by PC. ' : '') + 'Turn to aim, tilt to lift, flick to serve.'
    : 'Hold your phone like a paddle, screen up, top edge toward the PC. Keep a firm grip.'
  action.hidden = false
  action.disabled = false
  action.textContent = playing ? 'Recalibrate' : 'Calibrate'
  guided.hidden = false
  guided.textContent = '5-point calibration'
}
function showStep(g: Calibration) {
  const [title, arrow, tip] = steps[g.step]
  el('title').textContent = title
  el('face').textContent = arrow
  help.textContent = tip
  el('step').textContent = g.step === 5 ? 'Connection check' : 'Position ' + (g.step + 1) + ' of 5'
  Array.from(el('segments').children).forEach((node, i) => {
    node.className = i < g.step ? 'done' : i === g.step ? 'current' : ''
  })
  action.hidden = g.step !== 0
  action.disabled = true
  action.textContent = 'Set straight'
}
function capture(g: Calibration) {
  if (!g.advance(performance.now())) return
  if (input('haptics').checked) navigator.vibrate?.(16)
  if (g.step < steps.length) {
    showStep(g)
    return
  }
  offset.copy(g.offset)
  spans = g.spans
  mutedUntil = performance.now() + 300
  guide = undefined
  playing = true
  normalView()
}
guided.onclick = () => {
  if (guide) {
    guide = undefined
    if (!playing) link?.send({ calibration: 'cancel' })
    mutedUntil = performance.now() + 300
    normalView()
    return
  }
  guide = new Calibration(nextId)
  nextId += steps.length
  document.body.className = 'guiding'
  el('progress').hidden = el('tracking').hidden = false
  guided.textContent = 'Cancel calibration'
  showStep(guide)
}
// Send silent probes over the same fast channel as live paddle packets. Only
// advance when the PC has applied this step and returned a matching position.
setInterval(() => {
  const g = guide
  if (!g) return
  const now = performance.now()
  const problem = !link?.joined
    ? 'Waiting for the PC. Check the room on your computer.'
    : !latest || !motionStamp || now - stamp > 600 || now - motionStamp > 600
      ? 'Waiting for fresh motion data.'
      : !hasHeading
        ? 'Heading unavailable. Check motion access or use quick calibration.'
        : ''
  if (problem) g.resetHold()
  if (link?.joined) {
    const q = latest ? g.relative(latest) : new Quaternion()
    link.send(guidedPacket(q, zero, 1, g.spans, 0, 0, g.probe, now))
  }
  const connected = !problem && g.connected(now)
  const ready = !problem && g.confirmed(now)
  el('angle').textContent = problem ? 'Waiting' : g.readout || 'Measuring…'
  el('hold').style.width = g.progress * 100 + '%'
  el('verified').textContent = connected ? '✓ PC receiving paddle motion' : 'Checking paddle link…'
  el('verified').classList.toggle('good', connected)
  el('feedback').textContent =
    problem ||
    (!connected
      ? 'Waiting for PC confirmation'
      : !g.aligned
        ? 'Match the position above'
        : g.progress < 1
          ? 'Hold steady…'
          : ready
            ? 'Position locked'
            : 'Confirming position…')
  action.disabled = !ready
  if (ready && g.step > 0) capture(g)
}, 60)

action.onclick = async () => {
  if (guide) {
    capture(guide)
    return
  }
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
    normalView()
    return
  }
  if (!latest || !motionStamp) {
    help.textContent = 'No gyroscope or acceleration data yet. Check motion access and move your phone.'
    return
  }
  offset.copy(latest).invert()
  playing = true
  normalView()
  link?.send({ ready: true })
}
setInterval(() => {
  if (guide || !playing || !latest || !link?.joined) return
  const now = performance.now()
  if (now - stamp > 1600 || now - motionStamp > 1600) {
    help.textContent = 'Sensors stopped. Bring this tab forward and recalibrate.'
    return
  }
  const q = offset.clone().multiply(latest)
  const fresh = now - motionStamp < 100 && now >= mutedUntil
  const gain = Number(input('gain').value) * (input('left').checked ? -1 : 1)
  const a = fresh ? acc : zero
  link.send(
    spans
      ? guidedPacket(q, a, gain, spans, fresh ? yawRate : 0, fresh ? pitchRate : 0)
      : packet(q, a, gain),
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
    if (m?.probe) {
      guide?.receive(m)
      return
    }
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
