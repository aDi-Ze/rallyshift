import QRCode from 'qrcode'
import { Link, origin } from '../shared/link'
import { Motion, readPacket } from '../shared/motion'
export class Phone {
  token = crypto.randomUUID()
  link = new Link('phone-' + this.token, 0)
  motion = new Motion()
  url = origin() + '/controller/#' + this.token
  seen = 0
  private lastProbe = 0
  private probe = new Motion()
  get preview() {
    return this.probe.p
  }
  slide = 0
  step = 0
  private lastPacket = -1
  swing = () => {}
  get checking() {
    return !!this.lastProbe && this.link.joined && performance.now() - this.lastProbe < 1300
  }
  get ready() {
    return !!this.seen && this.link.joined && performance.now() - this.seen < 1300
  }
  constructor() {
    this.link.onchange = () => {
      if (!this.link.joined) {
        this.motion = new Motion()
        this.probe = new Motion()
        this.lastPacket = -1
        this.lastProbe = 0
        this.seen = 0
      }
    }
    this.link.ondata = (data) => {
      if (data?.calibration === 'cancel') {
        this.lastProbe = 0
        return
      }
      if (!(data instanceof ArrayBuffer)) return
      const sample = readPacket(data)
      if (!sample || sample[0] <= this.lastPacket) return
      this.lastPacket = sample[0]
      if (sample[15] > 0) {
        this.seen = 0
        this.lastProbe = performance.now()
        this.probe.apply(sample)
        this.step = (sample[15] - 1) % 6
        this.slide = sample[16] ?? 0
        const { x, y, yaw, pitch, roll } = this.probe.p
        this.link.send({ probe: sample[15], stamp: sample[0], x, y, yaw, pitch, roll }, true)
        return
      }
      if (this.lastProbe) this.motion = new Motion()
      this.lastProbe = 0
      this.seen = performance.now()
      if (this.motion.apply(sample)) this.swing()
    }
  }
  qr(canvas: HTMLCanvasElement) {
    canvas.title = this.url
    return QRCode.toCanvas(canvas, this.url, {
      width: 320,
      margin: 4,
      errorCorrectionLevel: 'M',
      color: { dark: '#031325' },
    })
  }
}
