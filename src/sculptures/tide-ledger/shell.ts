import {MathUtils, Vector3} from 'three/webgpu'

const tau = 2 * Math.PI
const sole = -1.3
const mouthAngle = 0.69
const chambersPerTurn = 9
export const septa = 16
export const mouth = septa + 1.5 // the final chamber grows on without another partition
const {smoothstep} = MathUtils

/** t counts chambers; s goes from the outer keel, across the cut flank to the inner seam (½) and back over the ribbed flank. Only the last chamber has a bore. */
export function shellPoint(t: number, s: number, bore = false) {
  const bud = Math.sqrt(1 - Math.max(0, 1 - t / 0.7) ** 2)
  const eye = 0.23 * (1 - smoothstep(t, 0, 2)) // leave a pearl of stone in the embryonic curl
  const flare = smoothstep(t, septa, mouth)
  const scale = bore ? 0.87 * Math.sqrt(1 - Math.max(0, 1 - (t - septa) / 0.75) ** 2) : 1
  const front = s <= 0.5
  const u = Math.cos(tau * (front ? s : 1 - s))
  const a = u * scale
  const b = (front ? 1 : -1) * Math.sqrt(1 - u * u) * scale
  // Bow each station into a septum. Slash the aperture back on the visitor’s side so the throat can be seen from below.
  const bow = 0.1 * a - (0.23 + 0.025 * Math.sin(tau * a)) * (1 - a * a)
  const angle = mouthAngle + (t - mouth) * tau / chambersPerTurn + smoothstep(t, 0, 0.7) * bow - 0.56 * flare * b
  // Each whorl is 3.1× the radius of the one nested inside it, leaving a slit of daylight between turns.
  const radius = 1.43 * 3.1 ** ((angle - mouthAngle) / tau)
  const rib = (0.5 + 0.5 * Math.cos(2 * tau * t)) ** 2 * (0.55 + 0.45 * Math.cos(Math.PI * t) ** 2 + 0.16 * a)
  const center = radius * (1 - eye)
  const width = radius * bud * (0.451 + 0.015 * rib + eye)
  const sin = Math.sin(angle)
  // Trim the keel in section. Where it is cut, the front and back meet a flat sole, not each other. No folded triangles under the foot.
  const cut = sin < 0 && (center + width) * sin < sole
  const outer = cut ? (sole / sin - center) / width : 1
  const radial = (a + 1) / 2 * (outer + 1) - 1
  const out = center + width * radial
  const arch = cut ? (front ? 1 : -1) * Math.sqrt(1 - radial * radial) : b
  const y = cut && (s === 0 || s === 1) ? 0 : 1.18 * (out * sin - sole)
  const rim = radius * (0.18 + bud * (0.11 * radial + 0.08 * sin))
  const relief = bore ? 0 : rib
  let profile = 1 + 0.12 * relief
  if (front) {
    profile = 0.42 + flare * (0.36 + 0.1 * relief)
    if (t < septa) {
      const crest = Math.cos(Math.PI * t) ** 16
      // Hollow the chambers, leaving the heel solid. The siphonal groove nicks each septum just inboard of the keel.
      const excavation = 1.22 * arch * (1 - crest) * (0.3 + 0.7 * smoothstep(y, 0, 0.24))
      const groove = 0.18 * Math.exp(-(((radial - 0.62) / 0.15) ** 2)) * crest * smoothstep(septa - t, 0, 0.5)
      profile -= smoothstep(t, 1, 6) * (excavation + groove)
    }
  }
  return new Vector3(out * Math.cos(angle), y, rim + radius * bud * 0.8 * arch * profile)
}
/** Roll over the lip in a half-circle sized to the local thickness, from the uncut flank to the inner wall. */
export function lipPoint(s: number, turn: number) {
  const outer = shellPoint(mouth, s)
  const inner = shellPoint(mouth, s, true)
  const tangent = outer.clone().sub(shellPoint(mouth - 1 / 64, s)).normalize()
  const reach = outer.distanceTo(inner) / 2
  return outer.lerp(inner, (1 - Math.cos(turn)) / 2).addScaledVector(tangent, reach * Math.sin(turn))
}
