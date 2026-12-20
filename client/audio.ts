import type { Cue } from '../shared/game'
export class Sound {
  context?: AudioContext
  output?: GainNode
  noise?: AudioBuffer
  muted = false
  unlock() {
    if (this.context) {
      void this.context.resume()
      return
    }
    const c = (this.context = new AudioContext())
    this.output = c.createGain()
    this.output.connect(c.destination)
    this.mute(this.muted)
    const noise = (this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate))
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    for (let i = 0; i < 3; i++) {
      const source = c.createBufferSource(),
        filter = c.createBiquadFilter(),
        gain = c.createGain()
      source.buffer = noise
      source.loop = true
      filter.type = 'bandpass'
      filter.frequency.value = 300 + i * 145
      filter.Q.value = 4
      gain.gain.value = 0.022
      source.connect(filter).connect(gain).connect(this.output)
      source.start(0, i * 0.73)
    }
  }
  mute(flag: boolean) {
    this.muted = flag
    if (this.output) this.output.gain.value = flag ? 0 : 0.55
  }
  play(kind: Cue | 'click', at = [0, 0, 1], speed = 4) {
    const c = this.context
    if (!c || this.muted) return
    const p = c.createPanner()
    p.positionX.value = at[0] * 1.6
    p.positionY.value = at[1] - 0.45
    p.positionZ.value = at[2] - 2.1
    p.rolloffFactor = 0.44
    p.connect(this.output!)
    const note = (hz: number, life: number, volume: number, delay = 0, noise = false) => {
      const gain = c.createGain(),
        t = c.currentTime + delay
      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.exponentialRampToValueAtTime(volume, t + 0.003)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + life)
      gain.connect(p)
      if (noise) {
        const s = c.createBufferSource(),
          filter = c.createBiquadFilter()
        s.buffer = this.noise!
        filter.type = 'bandpass'
        filter.frequency.value = hz
        filter.frequency.exponentialRampToValueAtTime(hz * 0.32, t + life)
        s.connect(filter).connect(gain)
        s.start(t)
        s.stop(t + life)
      } else {
        const s = c.createOscillator()
        s.frequency.setValueAtTime(hz, t)
        s.frequency.exponentialRampToValueAtTime(hz * 0.83, t + life)
        s.connect(gain)
        s.start(t)
        s.stop(t + life)
      }
    }
    if (kind === 'score') {
      note(690, 0.18, 0.2)
      note(1040, 0.26, 0.22, 0.11)
    } else if (kind === 'click') note(920, 0.06, 0.16)
    else if (kind === 'net') note(2700, 0.1, 0.55, 0, true)
    else if (kind === 'swing' || kind === 'serve') note(1100, 0.24, 0.42, 0, true)
    else if (kind === 'table' || kind === 'floor') {
      const freq = (kind === 'floor' ? 240 : 510) + 25 * speed
      note(freq, 0.115, 0.16 + speed * 0.04)
      note(freq * 2.8, 0.055, 0.13)
    } else if (kind !== 'miss') {
      const s = kind === 'light' ? 1 : kind === 'medium' ? 1.42 : 1.9
      note(360 * s, 0.108, 0.32 * s)
      note(1240 * s, 0.062, 0.2)
      note(4700, 0.047, 0.32 * s, 0, true)
    }
  }
}
