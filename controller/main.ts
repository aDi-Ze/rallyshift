import './style.css'
import { Quaternion } from 'three/src/math/Quaternion.js'
import { Vector3 } from 'three/src/math/Vector3.js'
import { Link } from '../shared/link'
import { orientation, packet, guidedPacket, type Spans } from '../shared/motion'
import { previewMarkup, updatePreview } from '../shared/preview'
import { Sensors, Sweep } from './sensors'
import { Calibration, steps } from './calibration'
const el = (id: string) => document.getElementById(id)!
const input = (id: string) => el(id) as HTMLInputElement
const help = el('help'),
  action = el('action') as HTMLButtonElement,
  guided = el('guided') as HTMLButtonElement
let guide: Calibration | undefined, spans: Spans | undefined
let nextId = 1,
  mutedUntil = 0
const sensors = new Sensors(),
  sweep = new Sweep()
let tiltMode = false,
  previousTilt = false
el('tracking').insertAdjacentHTML('beforebegin', previewMarkup)
const preview = document.querySelector<HTMLElement>('.paddle-preview')!
const axis = el('axis')
const zero = new Vector3()
const key = location.hash.slice(1)
let enabled = false,
  playing = false,
  latest: Quaternion | undefined,
  offset = new Quaternion(),
  acc = new Vector3(),
  count = 0,
  motionCount = 0,
  hz = 0,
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
function readPose(now: number) {
  if (!Number.isFinite(sensors.orientationTime)) return
  latest = tiltMode ? orientation(-sensors.roll * 2, sensors.pitch, 0) : sensors.pose
  guide?.observe(latest, now)
}
addEventListener('deviceorientation', (e) => {
  if (!enabled || e.beta == null || e.gamma == null) return
  const now = performance.now()
  sensors.orient(e, now)
  readPose(now)
  count++
})
addEventListener('devicemotion', (e) => {
  if (!enabled) return
  const now = performance.now()
  sensors.motion(e, now)
  if (sensors.motionTime !== now) return
  motionCount++
  acc.copy(sensors.acceleration)
  readPose(now)
  if (latest && (guide ? guide.step === 5 : playing) && now >= mutedUntil) {
    sweep.move(
      acc,
      (guide?.offset ?? offset).clone().multiply(latest),
      Math.hypot(sensors.yawRate, sensors.pitchRate, e.rotationRate?.gamma ?? 0),
      now,
    )
  }
})

function normalView() {
  document.body.className = playing ? 'playing' : ''
  preview.hidden = axis.hidden = true
  el('moves').hidden = playing
  el('progress').hidden = el('tracking').hidden = true
  el('face').textContent = '↟'
  el('title').textContent = playing ? 'Paddle ready' : 'Point at the screen'
  help.textContent = playing
    ? (spans ? '5 positions verified by PC. ' : '') +
      (tiltMode ? 'Tilt sideways to aim. ' : 'Turn to aim. ') +
      'Slide to move and flick to serve.'
    : 'Hold your phone like a paddle, screen up, top edge toward the PC. Keep a firm grip.'
  action.hidden = false
  action.disabled = false
  action.textContent = playing ? 'Recalibrate' : 'Calibrate'
  guided.hidden = false
  guided.textContent = '5-point calibration'
}
function showStep(g: Calibration) {
  const [title, arrow, tip] = steps[g.step]
  const sideways = g.step === 1 || g.step === 2
  el('title').textContent =
    tiltMode && sideways ? (g.step === 1 ? 'Tilt right 45°' : 'Tilt left 45°') : title
  el('face').textContent = arrow
  help.textContent =
    tiltMode && sideways
      ? 'Lower the ' + (g.step === 1 ? 'right' : 'left') + ' edge of the phone. Hold or tap to save.'
      : tip
  el('step').textContent = g.step === 5 ? 'Movement check' : 'Position ' + (g.step + 1) + ' of 5'
  Array.from(el('segments').children).forEach((node, i) => {
    node.className = i < g.step ? 'done' : i === g.step ? 'current' : ''
  })
  axis.hidden = g.step !== 1
  axis.textContent = tiltMode ? 'Use turns instead' : 'Turn not detected? Use side tilt'
  action.hidden = false
  action.disabled = true
  action.textContent = [
    'Set straight',
    'Save right',
    'Save left',
    'Save forward',
    'Save back',
    'Start playing',
  ][g.step]
}
function capture(g: Calibration, manual = false) {
  if (!g.advance(performance.now(), manual)) return
  if (input('haptics').checked) navigator.vibrate?.(16)
  if (g.step < steps.length) {
    showStep(g)
    return
  }
  offset.copy(g.offset)
  spans = g.spans
  sweep.reset()
  mutedUntil = performance.now() + 300
  guide = undefined
  playing = true
  normalView()
}
axis.onclick = () => {
  if (!guide) return
  tiltMode = !tiltMode
  // Capture a fresh neutral, since a roll-based heading uses a different basis.
  guide = new Calibration(nextId)
  nextId += steps.length
  showStep(guide)
  help.textContent = tiltMode
    ? 'Side tilt selected. Hold flat and tap Set straight again.'
    : 'Turn mode selected. Face the PC and tap Set straight again.'
}
guided.onclick = () => {
  if (guide) {
    guide = undefined
    tiltMode = previousTilt
    sweep.reset()
    if (!playing) link?.send({ calibration: 'cancel' })
    mutedUntil = performance.now() + 300
    normalView()
    return
  }
  previousTilt = tiltMode
  sweep.reset()
  guide = new Calibration(nextId)
  nextId += steps.length
  document.body.className = 'guiding'
  el('moves').hidden = true
  preview.hidden = false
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
    : !latest || now - Math.max(sensors.orientationTime, sensors.motionTime) > 1400
      ? 'Gently move the phone. If the angle stays still, allow motion access and reload.'
      : ''
  if (problem) g.resetHold()
  if (link?.joined) {
    const q = latest ? g.relative(latest) : new Quaternion()
    link.send(
      guidedPacket(
        q,
        zero,
        g.step === 5 ? Number(input('gain').value) : 1,
        g.spans,
        0,
        0,
        g.probe,
        now,
        sweep.metres,
      ),
    )
  }
  const connected = !problem && g.connected(now)
  const ready = !problem && g.confirmed(now, true)
  el('angle').textContent = problem
    ? 'Waiting'
    : tiltMode && (g.step === 1 || g.step === 2)
      ? Math.round(Math.abs(sensors.roll)) + '° ' + (sensors.roll > 0 ? 'right' : 'left')
      : g.readout || 'Measuring…'
  el('hold').style.width = g.progress * 100 + '%'
  el('verified').textContent = connected ? '✓ PC receiving paddle motion' : 'Checking paddle link…'
  el('verified').classList.toggle('good', connected)
  el('feedback').textContent =
    problem ||
    (!connected
      ? 'Waiting for PC confirmation'
      : !g.usable
        ? g.hint || 'Match the position above'
        : !g.aligned && ready
          ? 'Tap to save this angle or move closer to target'
          : g.progress < 1
            ? 'Hold steady…'
            : ready
              ? 'Position locked'
              : 'Confirming position…')
  action.disabled = !ready
  if (!problem && g.step > 0 && g.step < 5 && g.confirmed(now)) capture(g)
}, 60)

action.onclick = async () => {
  if (guide) {
    capture(guide, true)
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
  if (!latest || performance.now() - Math.max(sensors.motionTime, sensors.orientationTime) > 1600) {
    help.textContent = 'No orientation data yet. Check motion access and move your phone.'
    return
  }
  offset.copy(latest).invert()
  sweep.reset()
  playing = true
  normalView()
  link?.send({ ready: true })
}
setInterval(() => {
  if (guide || !playing || !latest || !link?.joined) return
  const now = performance.now()
  if (now - Math.max(sensors.orientationTime, sensors.motionTime) > 1600) {
    help.textContent = 'Sensors stopped. Bring this tab forward and recalibrate.'
    return
  }
  const q = offset.clone().multiply(latest)
  const fresh = now - sensors.motionTime < 100 && now >= mutedUntil
  const gain = Number(input('gain').value) * (input('left').checked ? -1 : 1)
  const a = fresh ? acc : zero
  link.send(
    spans
      ? guidedPacket(
          q,
          a,
          gain,
          spans,
          fresh ? sensors.yawRate : 0,
          fresh ? sensors.pitchRate : 0,
          0,
          now,
          sweep.metres,
        )
      : packet(q, a, gain, now, sweep.metres),
  )
}, 1000 / 75)
setInterval(() => {
  hz = Math.max(count, motionCount)
  count = motionCount = 0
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
      if (guide?.probe === m.probe && Number.isFinite(m.pitch)) updatePreview(preview, m, sweep.metres)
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
