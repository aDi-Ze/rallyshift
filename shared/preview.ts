import './preview.css'
import type { Pose } from './pose.ts'

export const previewMarkup = `<div class="paddle-preview" hidden>
 <div class="travel"><span>−15 cm</span><span>Center</span><span>+15 cm</span></div>
 <div class="sample-paddle"><i></i></div>
 <output>Checking motion…</output>
</div>`

export function updatePreview(
  node: HTMLElement,
  p: Pick<Pose, 'x' | 'pitch' | 'yaw' | 'roll'>,
  slide: number,
) {
  const d = 180 / Math.PI
  const bat = node.querySelector<HTMLElement>('.sample-paddle')!
  bat.style.left = 50 + (40 * p.x) / 0.89 + '%'
  bat.style.transform =
    'translate(-50%, -50%) perspective(200px) rotateY(' +
    -p.yaw +
    'rad) rotateX(' +
    p.pitch +
    'rad) rotateZ(' +
    (0.62 - p.roll) +
    'rad)'
  const label =
    'Slide ≈ ' +
    Math.round(slide * 100) +
    ' cm  ·  Turn ' +
    Math.round(-p.yaw * d) +
    '°  ·  Tilt ' +
    Math.round(p.pitch * d) +
    '°'
  const out = node.querySelector('output')!
  if (out.textContent !== label) out.textContent = label
}
