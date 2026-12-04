import hsl from 'okhsl'
import {color, float, max, mix, mx_fractal_noise_float, mx_noise_float, vec3} from 'three/tsl'
import {CylinderGeometry, MeshPhysicalNodeMaterial} from 'three/webgpu'

import {heightNormal, visibleDetail} from '#src/lib/materials/filters.ts'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {assembleFrame, ornament, place, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import {frameSurface} from '../lib/materials/frameAttributes.ts'

const imageDepth = -0.066
const birch = 0
const bark = 1
/** where the panel’s face lies, which the branches are nailed onto */
const panel = -0.068
/** a flat panel of birch bark the branches are nailed onto, its edge rounded */
const profile = FrameProfile.from([-0.005, imageDepth], birch)
  .line(-0.005, panel)
  .line(0.07, panel)
  .arc(0.076, -0.076, 0.4, {steps: 14})
  .line(0.076, frameBack)
  .line(-0.005, frameBack)
/**
 * The branches: how far they run on past the corners where they cross and in past the opening’s edge, their radius at their thick ends, how much thinner the stiles are and how far in front of the panel their axes lie, the rails’ lying on it and the stiles’ crossing over them, how far out their bark swells over the radius at most, its wander toward the viewer included, and how many pieces they are made of round them and per meter along them within the frame’s own budget, along them at least and at most.
 */
const branches = {
  overhang: 0.075,
  inner: 0.032,
  radius: 0.015,
  stileScale: 0.92,
  railLift: 1,
  stileLift: 2.6,
  swell: 1.63,
  sides: 14,
  perMeter: 20,
  pieces: [16, 48],
} as const
/** a repeatable value from −1 to 1 for the branch and the knot, which a seed picks */
const scatter = (seed: number, salt: number) => Math.sin(seed * 12.9898 + salt * 78.233)
/**
 * A branch along x of `length`, thicker at one end, bowing gently and wandering a little, its bark furrowed and swelling over a few knots, its sawn ends left flat, `detail` times as finely made round it and along it as within the frame’s own budget; its bark is mapped round and along it.
 */
function branch(length: number, radius: number, seed: number, detail: number) {
  const [fewest, most] = branches.pieces
  const pieces = Math.min(most, Math.max(fewest, Math.ceil(length * branches.perMeter))) * detail
  const cylinder = new CylinderGeometry(radius * 0.82, radius, length, branches.sides * detail, pieces)
  cylinder.rotateZ(Math.PI / 2)
  // Three knots at places of their own along it, each swelling out to one side.
  const knots = [0, 1, 2].map(index => ({
    at: (index - 1) * 0.3 + scatter(seed, index) * 0.12,
    toward: scatter(seed, index + 3) * Math.PI,
  }))
  const position = cylinder.getAttribute('position')
  for (let index = 0; index < position.count; index++) {
    const x = position.getX(index) / length
    const [y, z] = [position.getY(index), position.getZ(index)]
    const angle = Math.atan2(z, y)
    // Furrows wind slowly along the bark, and every knot swells it out over a few centimeters.
    const furrows = 0.06 * Math.sin(angle * 5 + x * length * 9 + seed) * Math.sin(x * length * 31 + seed * 2.3)
    const swelling = knots.reduce((sum, knot) => sum + 0.32 * Math.exp(-(((x - knot.at) * length / 0.018) ** 2)) * Math.max(0, Math.cos(angle - knot.toward)) ** 2, 0)
    const out = 1 + furrows + swelling
    // A gentle bow plus a wander, so no two branches are straight alike.
    position.setY(index, y * out + Math.sin(Math.PI * (x + 0.5)) * radius * 0.5 + Math.sin(x * 9 + seed) * radius * 0.18)
    position.setZ(index, z * out + Math.sin(x * 6.3 + seed * 1.7) * radius * 0.25)
  }
  cylinder.computeVertexNormals()
  // Round the branch as a share of a turn, along it in meters.
  const uv = cylinder.getAttribute('uv')
  for (let index = 0; index < uv.count; index++) {
    uv.setY(index, uv.getY(index) * length + seed)
  }
  return ornament(cylinder, {
    kind: 1,
    ownUv: true,
    cavity: 0,
  })
}
/** The Lodge’s: an Adirondack frame of rough branches crossing at the corners, nailed over a panel of birch bark. */
export default class TwigFrame extends PortraitFrame {
  override readonly description = 'An Adirondack camp frame for the Lodge: rough branches still in their furrowed, lichen-spotted bark, crossing at the corners and running on past them, nailed over a panel of paper birch bark banded with dark lenticels and peeling here and there.'
  override readonly front = panel + branches.radius * branches.stileLift + branches.radius * branches.stileScale * branches.swell
  override readonly imageDepth = imageDepth
  override readonly impactSound = 'hardwood'
  override readonly reach = 0.12
  override readonly tint = hsl.integer(68, 23, 40)
  override readonly title = 'Adirondack twig'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const halfWidth = width / 2
    const halfHeight = height / 2
    const detail = frameDetail(budget)
    const {inner, overhang, radius, stileScale, railLift, stileLift} = branches
    // The rails lie on the panel; the stiles cross over them in front.
    const rail = (seed: number) => branch(width + (inner + overhang) * 2, radius, seed, detail)
    const stile = (seed: number) => branch(height + (inner + overhang) * 2, radius * stileScale, seed, detail)
    return assembleFrame([
      ...sweepProfile(profile, halfWidth, halfHeight),
      [bark, place(rail(1), [{position: [0, halfHeight + inner, panel + radius * railLift]}])],
      [bark, place(rail(2.6), [{
        position: [0, -halfHeight - inner, panel + radius * railLift],
        angle: Math.PI,
      }])],
      [bark, place(stile(4.1), [{
        position: [halfWidth + inner, 0, panel + radius * stileLift],
        angle: -Math.PI / 2,
      }])],
      [bark, place(stile(5.7), [{
        position: [-halfWidth - inner, 0, panel + radius * stileLift],
        angle: Math.PI / 2,
      }])],
    ])
  }

  protected override createMaterials() {
    return [new BirchMaterial, new BarkMaterial]
  }
}
/**
 * Rough bark for the branches: furrowed along each branch, gray-brown over a reddish inner bark showing in the furrows, with lichen in patches. Its coordinates are the branch’s own, round it and along it.
 */
class BarkMaterial extends MeshPhysicalNodeMaterial {
  constructor() {
    super({roughness: 0.9})
    const surface = frameSurface()
    const p = surface.position
    const footprint = max(p.x.fwidth(), p.y.fwidth()).max(p.z.fwidth())
    // uv.x runs round the branch, uv.y along it.
    const round = surface.along.mul(Math.PI * 2)
    const along = surface.across
    const furrows = mx_noise_float(vec3(round.cos().mul(3), round.sin().mul(3), along.mul(6))).abs().smoothstep(0, 0.35).oneMinus()
    const flakes = mx_fractal_noise_float(p.mul(160), 3).mul(0.5).add(0.5)
    const lichen = mx_noise_float(p.mul(20)).mul(0.5).add(0.5).smoothstep(0.68, 0.8)
    const outer = mix(color(hsl.integer(67, 19, 34)), color(hsl.integer(72, 19, 48)), flakes)
    const barkColor = mix(mix(outer, color(hsl.integer(47, 51, 22)), furrows.mul(0.7)), color(hsl.integer(119, 38, 61)), lichen.mul(0.6))
    this.colorNode = barkColor
    this.roughnessNode = float(0.92).sub(lichen.mul(0.1))
    this.normalNode = heightNormal(furrows.mul(-0.0012).add(flakes.mul(0.0004)).mul(visibleDetail(footprint, 0.004).mul(0.7).add(0.3)))
  }
}
/** Paper birch bark: chalky white, banded by dark lenticels running along the members, peeling here and there to the tan bark under it. */
class BirchMaterial extends MeshPhysicalNodeMaterial {
  constructor() {
    super({roughness: 0.75})
    const surface = frameSurface()
    const p = surface.position
    const lenticels = mx_noise_float(vec3(surface.along.mul(18), surface.reach.mul(260), surface.member)).mul(0.5).add(0.5).smoothstep(0.78, 0.86)
    const peeling = mx_fractal_noise_float(vec3(surface.along.mul(6), surface.reach.mul(30), surface.member.add(4)), 3).mul(0.5).add(0.5).smoothstep(0.66, 0.7)
    const chalk = mx_noise_float(p.mul(90)).mul(0.5).add(0.5)
    const white = mix(color(hsl.integer(91, 18, 85)), color(hsl.integer(93, 26, 93)), chalk)
    this.colorNode = mix(mix(white, color(hsl.integer(56, 12, 16)), lenticels), color(hsl.integer(70, 44, 60)), peeling)
    this.normalNode = heightNormal(peeling.mul(-0.0003).sub(lenticels.mul(0.0001)))
  }
}
