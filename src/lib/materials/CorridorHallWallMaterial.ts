import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {color, float, Fn, If, mix, modelViewMatrix, normalViewGeometry, positionWorld, property, quadSwapX, quadSwapY, texture, uniform, vec2, vec3, vec4} from 'three/tsl'

import hall, {corridorHallWindow} from '#src/lib/gallery/corridorHall.ts'
import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'

import {size} from './corridor/floatMarks.ts'
import LodgeWoodMaterial from './LodgeWoodMaterial.ts'
import pixelField from './pixelFields/index.ts'

type Float = Node<'float'>
type Finish = {
  color: Node<'vec3'>
  normal: Node<'vec3'>
  roughness: Float
}

const {chairRail, floorY, frameZs: [first, second, third], northZ, post, skirting, southZ, wallPlate, windowBay, windowCasing} = hall
/** the foot of the plaster on the chair rail and its height up to the wall plate */
const foot = chairRail.middle + chairRail.height / 2
const height = wallPlate.bottom - foot
/** how long every bay but the first is */
const bayLength = third - second
/** How far the wainscot is stained, darker where the chair rail and the skirting shade it. */
function stain() {
  const h = positionWorld.y.sub(floorY)
  const gap = float(chairRail.middle - chairRail.height / 2).sub(h).mul(0.67).min(h.sub(skirting.height))
  return vec3(0.62, 0.56, 0.5).mul(gap.smoothstep(0, 0.063).mul(0.37).add(0.63))
}
/** Thin coats of the hall’s warm cream over a sandy scratch coat, floated on in passes, burnished where the float pressed and dried darker against the timber, which it couldn’t reach. */
function plaster(): Finish {
  // Which wall a mesh belongs to, so both read from left to right.
  const side = uniform(1).onObjectUpdate(({object}) => (object && object.matrixWorld.elements[12] < hall.centerX ? -1 : 1))
  const {z} = positionWorld
  // Every bay is as long as the next, but for the first, which is shorter.
  const regular = z.step(second)
  const bay = z.sub(second).div(bayLength).floor().add(1).max(0).toVar()
  const center = mix(float((first + second) / 2), bay.sub(0.5).mul(bayLength).add(second), regular)
  const half = mix(float(second - first), float(bayLength), regular).sub(post.width).mul(0.5)
  const x = z.sub(center).mul(side).toVar()
  const y = positionWorld.y.sub(floorY + foot).toVar()
  const {y: [sill, head], z: [left, right]} = corridorHallWindow
  const jamb = x.abs().sub((right - left) / 2 + windowCasing.width)
  const lintel = positionWorld.y.sub(head + windowCasing.width)
  const stool = float(sill - windowCasing.sillHeight).sub(positionWorld.y)
  // Only the wall toward the Lodge has the window; everywhere else, its casing is far away.
  const window = side.max(0).mul(bay.sub(windowBay).abs().oneMinus().max(0))
  const casing = jamb.max(lintel).max(stool).add(window.oneMinus().mul(10))
  const boundary = half.sub(x.abs()).min(y).min(float(height).sub(y)).min(casing)
  const marks = pixelField('floatMarks', {
    anisotropy: graphicsProfile.surfaceAnisotropy,
    blank: [128, 128, 128, 128],
    height: size,
    width: size,
  })
  const read = (uv: Node<'vec2'>) => texture(marks, uv).sub(128 / 255).toVar()
  // Continuous along the whole wall, so neither the grain nor its derivatives break at a post, but another piece of it on the other side.
  const point = vec2(z.mul(side), y.add(side.mul(2.94))).toVar()
  // The strokes drift instead of a single map stretching over the wall, and float and sand have scales and directions of their own, so nothing repeats down the hall.
  const wash = read(point.mul(vec2(0.102, 0.133)).add(point.yx.mul(vec2(-0.027, 0.036))))
  const drift = wash.ba.mul(vec2(0.086, 0.021))
  const skim = read(point.mul(0.47).add(drift))
  const grit = read(point.mul(1.71).add(drift.yx.mul(3)).add(skim.ba.mul(0.021)))
  const dust = read(point.yx.mul(4.27).add(skim.ba.mul(0.049)))
  const tone = wash.b.add(skim.b.mul(0.42)).add(grit.b.mul(0.28))
  const speck = grit.a.add(dust.a.mul(0.72))
  const tool = skim.a.add(speck.mul(0.7))
  const irregularity = skim.ba.mul(0.006).add(grit.ba.mul(0.002)).add(dust.ab.mul(0.0007))
  const brush = read(point.mul(vec2(0.73, 0.101)).add(irregularity.mul(2)))
  const bloom = tone.mul(0.53).add(brush.b.mul(0.32)).add(tool.mul(0.32))
  const cream = mix(color(hsl.integer(68, 36, 62)), color(hsl.integer(79, 36, 81)), bloom.add(0.54).clamp())
  const shade = boundary.smoothstep(0, 0.062).mul(0.23).add(0.77).mul(boundary.smoothstep(0, 0.31).mul(0.12).add(0.88))
  const grime = y.add(tone.mul(0.18)).smoothstep(0, 0.5).mul(0.17).add(0.83)
  const pits = speck.negate().smoothstep(0.26, 0.51)
  const tooth = skim.rg.mul(0.27).add(grit.rg.mul(0.37)).add(dust.gr.mul(0.32))
  return {
    color: cream.mul(shade).mul(grime).mul(tool.mul(0.15).sub(pits.mul(0.17)).add(1)),
    // It runs while the color is built, when `normalView` would already be the normal it is part of, so it tilts the wall’s own.
    normal: normalViewGeometry.sub(modelViewMatrix.mul(vec4(tooth.mul(0.79), 0, 0)).xyz),
    roughness: bloom.mul(-0.2).sub(tool.mul(0.16)).add(0.83).clamp(0.62, 0.98),
  }
}

/**
 * The walls of the Corridor’s long hall, which run along world z: the Corridor’s vertical boards, stained a shade darker, as a wainscot up to the chair rail, and slaked lime plaster above it in every bay between the posts. Beyond the hall, round the elbows, the walls keep the plain boards they share with the rest of the Corridor.
 *
 * Everything is mapped in world space, so it lines both walls alike. A pixel only builds the surface it shows, by the quad, as both take derivatives.
 */
export default class CorridorHallWallMaterial extends LodgeWoodMaterial {
  constructor() {
    super()
    // The cedar has neither a clear coat nor a glow, and working out that its glow is zero would build the boards again outside of their branch.
    this.clearcoatNode = null
    this.clearcoatRoughnessNode = null
    this.emissiveNode = null
    const lime = plaster()
    const inHall = positionWorld.z.step(northZ).mul(float(southZ).step(positionWorld.z)).toVar('hallWallInside')
    const plastered = inHall.mul(positionWorld.y.sub(floorY).step(chairRail.middle)).toVar('hallWallPlastered')
    const normal = property('vec3', 'hallWallNormal')
    const rough = property('float', 'hallWallRoughness')
    const {color: boards, normal: relief} = this.graph
    this.colorNode = Fn(builder => {
      // How many of a quad’s four pixels show plaster; without quad operations, every one of them builds both.
      let count: Float = float(2)
      if (builder.renderer.hasFeature('subgroups')) {
        const row = plastered.add(quadSwapX(plastered) as Float).toVar()
        count = row.add(quadSwapY(row) as Float).toVar()
      }
      const albedo = vec3(0).toVar()
      normal.assign(vec3(0))
      rough.assign(0.78)
      If(count.lessThan(4), () => {
        albedo.assign(mix(boards, boards.mul(stain()), inHall))
        normal.assign(relief)
      })
      If(count.greaterThan(0), () => {
        albedo.assign(mix(albedo, lime.color, plastered))
        normal.assign(mix(normal, lime.normal, plastered))
        rough.assign(mix(rough, lime.roughness, plastered))
      })
      return albedo
    })()
    this.normalNode = normal.normalize()
    this.roughnessNode = rough
  }
}
