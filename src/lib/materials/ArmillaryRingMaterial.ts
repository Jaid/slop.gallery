import type {MetalGraph} from 'metal-materials'

import {materialProperty} from 'material-graph-kit'
import {degreesToRadians} from 'math'
import MetalMaterial from 'metal-materials'
import {atan, exp, float, max, mix, positionLocal, vec2} from 'three/tsl'
import {Color, Vector4} from 'three/webgpu'

import {armillaryBand} from '../gallery/moonfall/ArmillaryBandGeometry.ts'
import {heightNormal, inside, line, visibleDetail} from './filters.ts'
import {metalFinishes, withMetalOutputs} from './metals.ts'
import {studioEnvironment} from './studio.ts'

/** The engraving every band shares, reading its radius, bead and hue from the material. */
function engraving(graph: MetalGraph) {
  const ring = materialProperty('armillary', 'vec4')
  const hue = materialProperty('inlayColor', 'color')
  const radius = ring.x
  const p = positionLocal
  const turn = atan(p.y, p.x).div(Math.PI * 2).fract()
  const tail = exp(ring.y.sub(turn).fract().mul(-14)).mul(2.6)
  const across = p.z
  const broad = p.xy.length().sub(radius).abs().greaterThan(armillaryBand.thickness / 2 - 0.0005).select(float(1), float(0))
  const degrees = turn.mul(360)
  /** the distance along the ring to the nearest mark every `step` degrees */
  const arc = (step: number) => degrees.div(step).add(0.5).fract().sub(0.5).mul(radius.mul(degreesToRadians(step)))
  const half = armillaryBand.width / 2
  const tick = (step: number, from: number, width: number) => line(arc(step), width).mul(across.smoothstep(from - 0.0006, from + 0.0006))
  const scale = across.lessThan(half * 0.78).and(across.greaterThan(-half * 0.55)).select(float(1), float(0))
  const ticks = max(max(tick(1, half * 0.4, 0.0007), tick(5, half * 0.05, 0.0009)), tick(10, -half * 0.35, 0.001)).mul(scale)
  const rules = max(line(across.sub(half * 0.78), 0.0007), line(across.add(half * 0.55), 0.0007))
  const marks = inside(vec2(arc(30), across.add(half * 0.32)).length().sub(0.0028))
  const inlay = max(max(ticks, rules), marks).mul(broad)
  // From afar the fine lines fade to a faint glow instead of shimmering.
  const shown = inlay.mul(visibleDetail(across.fwidth(), 0.0012).mul(0.7).add(0.3))
  const glow = tail.add(0.9)
  return {
    color: mix(graph.reflectance, hue.mul(0.3), shown),
    emissive: hue.mul(shown.mul(glow).mul(3.2).add(broad.oneMinus().mul(glow).mul(1.1))),
    normal: heightNormal(graph.relief.sub(inlay.mul(0.00025))),
    roughness: graph.roughness.add(shown.mul(0.3)),
  }
}
let shared: ReturnType<typeof engraving> | undefined

/**
 * A ring of the orbital sculpture as an engraved armillary band of `armillaryBandGeometry`: the gallery’s dark armillary bronze, its outer and inner faces graduated in degrees like an astronomical instrument, with longer ticks every 5° and 10°, a mark every 30° and a rule along either side of the scale.
 *
 * The engraving is filled with a luminous inlay in the ring’s `hue`, which flares in a comet’s tail behind the bead the way the glowing tube did; the narrow edges glow faintly too, so the ring still draws its circle in the dark room. {@link turnBead} places the bead. The degrees are laid out in meters of arc, so the lines keep their width on every ring, and all of them share one shader.
 */
export default class ArmillaryRingMaterial extends MetalMaterial {
  /** the band’s radius in meters and where its bead is, from 0 to 1 round it from +x */
  readonly armillary = new Vector4
  readonly inlayColor: Color

  constructor(radius: number, hue: number) {
    super(metalFinishes.armillaryBronze, {environment: studioEnvironment})
    this.name = 'Armillary band'
    this.armillary.x = radius
    this.inlayColor = new Color(hue)
    shared ??= engraving(this.graph)
    this.colorNode = shared.color
    this.emissiveNode = shared.emissive
    this.normalNode = shared.normal
    this.roughnessNode = shared.roughness
    withMetalOutputs(this)
  }

  /** Moves the bead to `phase`, from 0 to 1 round the ring from +x. */
  turnBead(phase: number) {
    this.armillary.y = phase
  }
}
