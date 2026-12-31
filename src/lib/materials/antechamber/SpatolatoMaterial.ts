import type {Wall} from '#src/lib/placement/wallGeometry.ts'
import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {color, float, mix, modelPosition, positionLocal, roughness, texture, vec2} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {defaultBaseboardHeight} from '#src/lib/gallery/architectureDimensions.ts'
import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'
import MaterialOutputsNode from '#src/lib/rendering/MaterialOutputsNode.ts'

import {slopeNormal, visibleDetail} from '../filters.ts'
import pixelField from '../pixelFields/index.ts'
import {bandBy} from '../walls/localWallPlane.ts'
import {size as mineralSize} from './mineral.ts'
import {size as trowelSize} from './trowel.ts'
import wallLayout from './wallLayout.ts'

type Float = Node<'float'>
type Point = Node<'vec2'>

/**
 * A rounded bead of the given radius around `offset`, as a pixel `width` wide sees it at `distance`: how much of its crown the pixel covers and how steeply it rises across it, both on average.
 *
 * Either is worked out exactly, so a bead thinner than a pixel fades into its surroundings instead of breaking into dashes that crawl along it.
 */
function bead(distance: Float, width: Float, offset: number, radius: number) {
  const at = distance.sub(offset)
  const [from, to] = [at.sub(width.mul(0.5)), at.add(width.mul(0.5))].map(end => end.div(radius).clamp(-1, 1).toVar())
  const area = (end: Float) => end.sub(end.mul(end).mul(end).div(3))
  return {
    cover: area(to).sub(area(from)).mul(radius).div(width),
    rise: from.mul(from).sub(to.mul(to)).div(width),
  }
}
/** The grain of the lime at several scales. It carries on over the returns of the moldings as well as over their faces, and every wall takes another piece of it. */
function grain() {
  const map = pixelField('mineral', {
    width: mineralSize,
    height: mineralSize,
    anisotropy: graphicsProfile.surfaceAnisotropy,
    blank: [128, 128, 128, 128],
  })
  const q = positionLocal.xy.add(positionLocal.z.mul(vec2(0.77, -0.62))).add(modelPosition.xz.mul(vec2(2.42, 0.79)))
  const read = (scale: number) => texture(map, q.mul(scale)).sub(128 / 255).toVar()
  const cloud = read(0.089)
  const bloom = read(0.267)
  const grit = read(1.13)
  const sand = read(3.13)
  return {
    q,
    cloud,
    bloom,
    grit,
    sand,
    dust: grit.a.add(sand.a.mul(0.82)),
    tooth: grit.rg.add(sand.gr.mul(0.82)).add(bloom.rg.mul(0.28)),
    wash: cloud.b.add(bloom.b.mul(0.56)).add(grit.b.mul(0.28)),
  }
}

/**
 * The Antechamber’s spatolato: warm lime over a less even first coat, small crossing strokes of the trowel and flecks of marble closed into the wax. The same material dresses the baseboards, casings and cornices, with a bead, a hollow and a finer bead run along them.
 *
 * All its relief is in the normal, so pictures hang flat on it, and it reads everything about a wall from uniforms, so all the Antechamber’s walls share one shader.
 */
export default class SpatolatoMaterial extends MeshStandardNodeMaterial {
  constructor(walls: ReadonlyArray<Wall>) {
    super({
      name: 'Spatolato',
      envMapIntensity: 0.6,
    })
    const wall = wallLayout(walls)
    const {distance, step, trim} = wall
    const {bloom, cloud, dust, grit, q, sand, tooth, wash} = grain()
    const strokes = pixelField('trowel', {
      width: trowelSize,
      height: trowelSize,
      blank: [128, 128, 128, 128],
      anisotropy: graphicsProfile.surfaceAnisotropy,
    })
    const drift = vec2(cloud.b, bloom.b).mul(0.18).add(grit.ba.mul(vec2(0.032, 0.003)))
    const floated = texture(strokes, q.add(drift).mul(0.239)).sub(0.5)
    const skimmed = texture(strokes, vec2(q.y.negate(), q.x).add(drift.mul(0.53)).mul(0.447)).sub(0.5)
    const polish = floated.g.add(skimmed.g).mul(1.43).add(0.47).clamp()
    const stroke = floated.r.add(skimmed.r.mul(0.84))
    const chips = sand.a.add(grit.a.mul(0.61))
    const pits = chips.smoothstep(-0.59, -0.415).oneMinus()
    const specks = chips.smoothstep(0.32, 0.53)
    const chalk = wash.mul(0.14).add(stroke.mul(0.325)).add(grit.b.mul(0.058)).add(sand.b.mul(0.049))
    const milk = color(hsl.integer(88, 37, 94.5))
    const lime = color(hsl.integer(91, 33, 85)).mul(chalk.add(1.03)).mul(dust.mul(0.093).sub(pits.mul(0.26)).add(1))
    // Less light reaches the edges of the field, which the ambient occlusion of the heavy mode shows by itself in part.
    const reach = graphicsProfile.postprocessing ? 0.16 : 0.32
    const face = mix(lime, milk, specks.mul(0.74)).mul(distance.smoothstep(0, 0.13).mul(reach).add(1 - reach))
    const coat = floated.ba.add(skimmed.ab.mul(vec2(1, -1))).mul(0.14).mul(visibleDetail(step, 0.045))
    const molding = this.molding(wall, color(hsl.integer(87, 26, 85)).mul(wash.mul(0.08).add(1)), milk.rgb, {
      dust,
      wash,
    })
    this.colorNode = mix(face, molding.color, trim)
    this.roughnessNode = mix(float(0.51).sub(polish.mul(0.26)).add(pits.mul(0.23)).sub(dust.mul(0.12)), molding.roughness, trim).add(step.smoothstep(0.002, 0.018).mul(0.075)).clamp(0.27, 0.85)
    this.normalNode = slopeNormal(tooth.mul(0.14).mul(visibleDetail(step, 0.014)).add(mix(coat, molding.slope, trim)))
    // Don’t trace a sharp reflection of the room in the wax.
    this.mrtNode = new MaterialOutputsNode({metalrough: vec2(0, roughness)})
  }

  /** The profile run along the baseboards, the casings with their plinths and both bands of the cornice, with a dark quirk where a bead meets the flat. */
  private molding({molding, pixel, step, x, y}: ReturnType<typeof wallLayout>, stock: Node<'vec3'>, accent: Node<'vec3'>, {dust, wash}: Record<'dust' | 'wash', Float>) {
    const {edge, front, inward} = molding()
    const width = inward.abs().dot(pixel).max(0.0001).toVar()
    const lip = bead(edge, width, 0.021, 0.01)
    const hollow = bead(edge, width, 0.06, 0.024)
    const astragal = bead(edge, width, 0.043, 0.005)
    const line = (offset: number, radius: number) => bandBy(edge.sub(offset), radius, step)
    const quirk = line(0.034, 0.0026).add(line(0.009, 0.0016)).add(line(0.048, 0.0018)).clamp()
    const raised = line(0.021, 0.01).max(line(0.043, 0.0035)).mul(front)
    const foot = y.smoothstep(0, 0.065).mul(0.28).add(0.72)
    const shade = lip.cover.mul(0.11).sub(quirk.mul(0.46)).sub(hollow.cover.mul(0.14)).mul(front).add(1).mul(foot)
    const joint = bandBy(x.sub(x.mul(0.5).round().mul(2)), 0.001, step).mul(float(y.lessThan(defaultBaseboardHeight))).mul(0.2)
    const slope: Point = inward.mul(lip.rise.mul(0.005).sub(hollow.rise.mul(0.004)).add(astragal.rise.mul(0.002)).mul(front))
    return {
      color: mix(stock, accent, raised).mul(shade).mul(wash.mul(0.09).add(dust.mul(0.105)).add(1).sub(joint)),
      roughness: dust.mul(0.12).add(0.48).sub(raised.mul(0.12)),
      slope,
    }
  }
}
