import type {Node, Texture} from 'three/webgpu'

import {float, Fn, mix, mx_fractal_noise_float, mx_noise_float, positionGeometry, time, vec3, vec4} from 'three/tsl'

import {chartAtDepth, knotChart, refractedView} from '../../candidates/claude_opus/lib/knotChart.ts'
import {pigment} from '../../candidates/claude_opus/lib/pigment.ts'
import {cellNoiseVec3} from '../../lib/cellNoiseVec3.ts'
import KnotMaterial from '../../lib/KnotMaterial.ts'
import {proceduralNormal} from '../../lib/proceduralNormal.ts'
import knotData from './data.ts'

/** Closest crystal grain at a point: random identity in `xyz`, distance to the grain boundary in `w`. Jitter stays small enough that the eight closest cells suffice. */
const grainAt = Fn(([point]: [Node<'vec3'>]) => {
  const base = point.sub(0.5).floor()
  let nearest: Node<'float'> = float(9)
  let second: Node<'float'> = float(9)
  let identity: Node<'vec3'> = vec3(0)
  for (let corner = 0; corner < 8; corner++) {
    const cell = base.add(vec3(corner & 1, corner >> 1 & 1, corner >> 2 & 1))
    const hash = cellNoiseVec3(cell.add(0.5)).toVar()
    const distance = point.sub(cell).sub(hash.mul(0.7).add(0.15)).length().toVar()
    const closer = distance.lessThan(nearest).toVar()
    second = closer.select(nearest, second.min(distance)).toVar()
    identity = closer.select<'vec3'>(hash, identity).toVar()
    nearest = nearest.min(distance).toVar()
  }
  return vec4(cellNoiseVec3(identity.mul(977)), second.sub(nearest))
}).setLayout({
  name: 'grainAt',
  type: 'vec4',
  inputs: [{
    type: 'vec3',
    name: 'point',
  }],
})
const bell = (x: Node<'float'>, center: number, width: number) => x.sub(center).div(width).pow(2).negate().exp()
/** Linear RGB of a narrow band of light, by wavelength in nanometers. Fades to black outside the visible range. */
const wavelengthColor = (wavelength: Node<'float'>) => vec3(
  bell(wavelength, 618, 42).add(bell(wavelength, 432, 20).mul(0.32)),
  bell(wavelength, 541, 36),
  bell(wavelength, 462, 30),
)
/** Black opal in ironstone. The play of color is computed like in the real stone: every grain is a tiny crystal of stacked spheres that reflects only the wavelength matching its spacing and its tilt against the line of sight. Walking around it lets whole patches ignite, slide through the spectrum and go dark. */
export default class extends KnotMaterial {
  constructor(environment: Texture) {
    super(environment, 0.5)
    this.name = knotData.id
    const p = positionGeometry
    const knot = knotChart()
    const {along, around, normal, near, facing} = knot
    const inward = refractedView(knot, 1.45)
    const ray = along.mul(inward.x).add(around.mul(inward.y)).sub(normal.mul(inward.z))
    // The lamp above the showcase sways a little, so the fire never freezes.
    const sway = vec3(time.mul(0.23).sin().mul(0.09), time.mul(0.17).cos().mul(0.07), time.mul(0.29).sin().mul(0.06))
    const look = ray.add(sway).normalize()
    const fire = (depth: number, scale: number, sharpness: number, striation: number) => {
      const {travel} = chartAtDepth(knot, inward, depth)
      const position = p.add(ray.mul(travel)).mul(scale)
      const warped = position.add(mx_noise_float(position.mul(0.6)).mul(0.35))
      const grain = grainAt(warped)
      const axis = grain.xyz.mul(2).sub(1).add(0.001).normalize()
      const cosine = look.dot(axis).abs()
      // Stacking faults: fine parallel sheets, each with a slightly different spacing.
      const sheetAxis = grain.yzx.mul(2).sub(1).cross(axis).add(0.001).normalize()
      const sheetPhase = warped.dot(sheetAxis).mul(striation)
      const sheets = sheetPhase.sin().add(sheetPhase.mul(2.7).add(grain.x.mul(9)).sin().mul(0.5)).mul(sheetPhase.fwidth().smoothstep(0.7, 2.4).oneMinus())
      const wavelength = grain.x.mul(195).add(478).mul(cosine.mul(0.36).add(0.64)).add(sheets.mul(9))
      const ignition = cosine.add(sheets.mul(0.022)).smoothstep(1 - sharpness, 1.06 - sharpness * 0.35)
      const seam = grain.w.smoothstep(0.005, 0.07)
      return {
        glow: wavelengthColor(wavelength).mul(ignition).mul(seam.mul(0.75).add(0.25)),
        veil: ignition.mul(seam),
      }
    }
    const upper = fire(0.003, 15, 0.27, 21)
    const middle = fire(0.017, 9, 0.33, 26)
    const lower = fire(0.042, 5.5, 0.42, 30)
    const pinfire = fire(0.001, 52, 0.2, 9)
    let glow: Node<'vec3'> = lower.glow.mul(0.42)
    glow = glow.mul(middle.veil.mul(-0.85).add(1)).add(middle.glow.mul(0.7))
    glow = glow.mul(upper.veil.mul(-0.92).add(1)).add(upper.glow.mul(0.8))
    glow = glow.add(pinfire.glow.mul(near.mul(0.4)))
    // Layers that overlap would wash out to pastel, but spectral light stays pure.
    glow = mix(vec3(glow.dot(vec3(0.2126, 0.7152, 0.0722))), glow, 1.4).max(0)
    // Milky silica drifts between the grains and scatters a trace of blue.
    const milk = mx_fractal_noise_float(p.add(ray.mul(0.03)).mul(6), 3, 2.1, 0.5).mul(0.5).add(0.5)
    const haze = mix(pigment(262, 90, 5), pigment(245, 80, 20), milk.smoothstep(0.35, 0.8)).mul(0.5)
    // Ribs of ironstone frame the opal, the way it grows in Queensland boulders.
    const rock = mx_fractal_noise_float(p.mul(3.7).add(vec3(3.1, 7.7, 1.3)), 4, 2.15, 0.52)
    const matrixField = rock.abs().oneMinus().sub(0.9).add(mx_noise_float(p.mul(2.3)).mul(0.085))
    const matrix = matrixField.smoothstep(0.022, 0.034)
    const rim = matrixField.sub(0.022).abs().smoothstep(0.012, 0)
    const grit = mx_fractal_noise_float(p.mul(46), 3, 2.2, 0.55)
    const ironstone = mix(pigment(38, 70, 13), pigment(58, 72, 40), grit.mul(0.5).add(0.5)).add(pigment(70, 90, 60).mul(rim).mul(0.35))
    const veinlets = grit.abs().smoothstep(0.045, 0.01).mul(matrix)
    this.colorNode = mix(pigment(262, 60, 4), ironstone, matrix)
    this.metalnessNode = matrix.mul(rim.mul(0.5).add(0.18))
    this.roughnessNode = mix(float(0.06), grit.mul(0.18).add(0.52), matrix)
    this.clearcoatNode = matrix.mul(-0.75).add(1)
    this.clearcoatRoughness = 0.02
    this.normalNode = proceduralNormal(matrixField.smoothstep(0.012, 0.05).mul(0.0042).add(grit.mul(matrix).mul(0.0016)).add(mx_noise_float(p.mul(11)).mul(0.0007)), 1)
    const fireVisible = matrix.oneMinus().add(veinlets.mul(0.8))
    this.emissiveNode = glow.mul(fireVisible).mul(facing.mul(0.35).add(0.8)).add(haze.mul(matrix.oneMinus()))
  }
}
