import QRCode from 'qrcode'
import { Link, origin } from '../shared/link'
import { Motion } from '../shared/motion'
export class Phone {
  token = crypto.randomUUID()
  link = new Link('phone-' + this.token, 0)
  motion = new Motion()
  url = origin() + '/controller/#' + this.token
  seen = 0
  swing = () => {}
  get ready() {
    return !!this.seen && this.link.joined && performance.now() - this.seen < 1300
  }
  constructor() {
    this.link.onchange = () => {
      if (!this.link.joined) {
        this.motion = new Motion()
        this.seen = 0
      }
    }
    this.link.ondata = (data) => {
      if (data instanceof ArrayBuffer && data.byteLength === 36) {
        this.seen = performance.now()
        if (this.motion.sample(data)) this.swing()
      }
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
