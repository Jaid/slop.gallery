import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {color, float, mix, modelPosition, roughness, texture, vec2, vec3} from 'three/tsl'
import {MeshPhysicalNodeMaterial, MirroredRepeatWrapping} from 'three/webgpu'

import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'
import MaterialOutputsNode from '#src/lib/rendering/MaterialOutputsNode.ts'

import {insideBy, slopeNormal, visibleDetail} from '../../filters.ts'
import pixelField from '../../pixelFields/index.ts'
import {studioEnvironment} from '../../studio.ts'
import {size as grainSize} from '../../vesper/limeAndLeaf.ts'
import {bandBy} from '../../walls/localWallPlane.ts'
import {corniceFoot, halfWidth, railTop} from '../field.ts'
import wallLayout from '../wallLayout.ts'
import {height, width} from './garden.ts'

type Float = Node<'float'>

const {postprocessing, surfaceAnisotropy: anisotropy} = graphicsProfile
/** half the width of a hide and its height, in meters: ten halves from the middle of a main wall to its corner, five in the vestibule, and two hides between the moldings */
const [halfHide, hide] = [halfWidth / 10, (corniceFoot - railTop) / 2]
/** how wide the border is, and how far apart its nails are driven in */
const [border, pitch] = [0.104, 0.066]
const nail = 0.0125

/**
 * Gilt leather, as Córdoba and Mechelen hung it in rooms like this: hides silvered, varnished to gold, pressed over a carved mold and painted in glazes the leaf shines through. What grows on them is the garden of the room’s own carpet, its palmettes, roses and saz leaves, on the indigo of the carpet’s border. A band of jade between gilt ropes, nailed with brass, runs round every wall and arch.
 */
export default class CordovanMaterial extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      name: 'Gilt leather',
      envMap: studioEnvironment,
      envMapIntensity: 0.3,
    })
    const {edge, foot, head, p, pixel, side} = wallLayout()
    const field = {
      width,
      height,
      anisotropy,
    }
    const paint = pixelField('cordovanPaint', {
      ...field,
      blank: [15, 34, 66, 0],
      color: true,
    })
    const mold = pixelField('cordovanRelief', {
      ...field,
      blank: [128, 128],
    })
    paint.wrapS = MirroredRepeatWrapping
    mold.wrapS = MirroredRepeatWrapping
    const uv = vec2(p.x.div(halfHide), p.y.sub(railTop).div(hide))
    const glaze = texture(paint, uv).toVar()
    const mirrored = uv.x.mod(2).lessThan(1).select(float(1), float(-1))
    const pressed = texture(mold, uv).rg.sub(128 / 255).mul(2).mul(vec2(mirrored, 1))
    const grain = pixelField('limeAndLeaf', {
      width: grainSize,
      height: grainSize,
      anisotropy,
      blank: [128, 128, 128, 128],
    })
    const at = p.add(modelPosition.xz)
    const wash = texture(grain, at.mul(0.31)).sub(0.5).toVar()
    const hideGrain = texture(grain, at.mul(2.3)).sub(0.5).toVar()
    const pores = texture(grain, at.mul(6.7)).sub(0.5).toVar()
    // Over the cornice and under the border the hides are plain.
    const trim = this.border(edge(), pixel)
    const plain = trim.cover.max(float(head.lessThan(0))).toVar()
    const bare = color(hsl.integer(257, 52, 16))
    const leaf = glaze.a.mul(plain.oneMinus()).max(trim.gold).toVar()
    // The ground round the flowers is pricked with rows of little rings, which catch the light as a haze from afar.
    const ground = glaze.a.smoothstep(0.02, 0.12).oneMinus().mul(plain.oneMinus())
    const row = p.y.div(0.0088)
    const prick = vec2(p.x.div(0.0102).add(row.floor().mul(0.5)).fract(), row.fract()).sub(0.5).mul(vec2(0.0102, 0.0088)).add(hideGrain.rg.mul(0.006)).toVar()
    const ring = bandBy(prick.length().sub(0.0024), 0.0007, pixel).mul(ground).mul(visibleDetail(pixel, 0.007))
    const age = wash.b.mul(0.34).add(hideGrain.b.mul(0.2)).add(1)
    const worn = hideGrain.a.add(pores.a.mul(0.6)).smoothstep(0.24, 0.5)
    const painted = mix(mix(glaze.rgb, bare, plain), trim.color, trim.cover)
    // One row of hides is laid edge to edge over the other and sewn from behind.
    const sewn = bandBy(uv.y.sub(uv.y.round()).abs().mul(hide), 0.0012, pixel).mul(plain.oneMinus())
    const shade = this.shade(side.min(foot).min(head))
    this.colorNode = painted.mul(leaf.mul(0.36).add(0.62)).mul(age).mul(ring.mul(0.7).add(1)).mul(worn.mul(-0.3).add(1)).mul(sewn.mul(-0.35).add(1)).mul(shade)
    this.metalnessNode = leaf.mul(0.72).mul(worn.mul(-0.5).add(1))
    this.roughnessNode = mix(float(0.64), float(0.47), leaf).add(wash.a.mul(0.12)).add(hideGrain.a.mul(0.14)).add(worn.mul(0.12)).add(pixel.smoothstep(0.002, 0.014).mul(0.12)).clamp(0.24, 0.85)
    // Varnish on bare paint shines less than on leaf, or the lamp would bleach the indigo.
    this.specularIntensityNode = leaf.mul(0.78).add(0.22)
    const skin = hideGrain.rg.mul(0.1).add(pores.rg.mul(0.13)).add(wash.rg.mul(0.05))
    this.normalNode = slopeNormal(mix(pressed.mul(visibleDetail(pixel, 0.02)), trim.slope, plain).add(skin))
    // The leaf reflects a studio instead of tracing the room, where it would mirror the frames hung on it.
    this.mrtNode = new MaterialOutputsNode({metalrough: vec2(0, roughness)})
  }

  /** The band along everything the leather meets: jade between two ropes of gilt, with a domed nail of brass every few centimeters. */
  private border({along, distance, inward, width: span}: ReturnType<ReturnType<typeof wallLayout>['edge']>, pixel: Float) {
    const across = distance.sub(border / 2).toVar()
    const cover = insideBy(across.abs().sub(border / 2), span).toVar()
    const rope = across.abs().sub(border / 2 - 0.009).toVar()
    const roped = insideBy(rope.abs().sub(0.0062), span).toVar()
    const twist = along.add(rope.mul(1.2)).mul(Math.PI * 2 / 0.013)
    const strands = twist.cos().mul(visibleDetail(pixel, 0.011)).toVar()
    const cell = along.sub(along.div(pitch).round().mul(pitch)).toVar()
    const hub = vec2(cell, across).toVar()
    const reach = hub.length().toVar()
    const head = insideBy(reach.sub(nail), pixel).toVar()
    const socket = insideBy(reach.sub(nail * 1.35), pixel).mul(head.oneMinus())
    const petal = insideBy(vec2(float(pitch / 2).sub(cell.abs()), across).abs().dot(vec2(0.55, 0.84)).sub(0.0078), pixel).toVar()
    // From afar the nails run together into a faint line instead of breaking into dots.
    const studs = mix(float(0.24), head.max(petal.mul(0.9)), visibleDetail(pixel, 0.034)).mul(insideBy(rope.add(0.0062), span))
    const gold = roped.max(studs).mul(cover)
    const tangent = vec2(inward.y, inward.x.negate())
    const dome = tangent.mul(cell).add(inward.mul(across)).div(nail).mul(-1.1).mul(head)
    return {
      cover,
      gold: gold.toVar(),
      color: mix(color(hsl.integer(178, 74, 21)).mul(socket.mul(-0.65).add(1)), color(hsl.integer(78, 74, 66)).mul(roped.mul(strands).mul(0.22).add(0.9)), gold),
      slope: inward.mul(rope.div(0.0062).clamp(-1, 1)).mul(across.sign()).mul(-0.8).mul(roped).add(dome).add(tangent.mul(strands.mul(roped).mul(0.16))),
    }
  }

  /** Less light reaches the leather along its moldings, which the ambient occlusion of the heavy mode shows by itself in part. */
  private shade(distance: Float) {
    const dim = postprocessing ? 0.2 : 0.36
    return mix(vec3(1 - dim), vec3(1), distance.smoothstep(0, 0.16))
  }
}
