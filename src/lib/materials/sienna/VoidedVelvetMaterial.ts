import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {color, float, mix, modelPosition, normalViewGeometry, positionViewDirection, roughness, texture, vec2} from 'three/tsl'
import {MeshPhysicalNodeMaterial, MirroredRepeatWrapping} from 'three/webgpu'

import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'
import MaterialOutputsNode from '#src/lib/rendering/MaterialOutputsNode.ts'

import {insideBy, slopeNormal, visibleDetail} from '../filters.ts'
import pixelField from '../pixelFields/index.ts'
import {size as grainSize} from '../vesper/limeAndLeaf.ts'
import {bandBy} from '../walls/localWallPlane.ts'
import {railTop} from './field.ts'
import {halfRepeat, height, reach, repeatHeight, width} from './velvetDie.ts'
import wallLayout from './wallLayout.ts'

type Float = Node<'float'>

const {postprocessing, surfaceAnisotropy: anisotropy} = graphicsProfile
const tau = Math.PI * 2
/** how far apart the loops of the gold thread and the ends of the satin lie, in meters */
const [loop, end] = [0.0021, 0.0011]
/** how wide the galloon is */
const breadth = 0.066
/** how many pixels wide an edge is drawn: wider without the temporal antialiasing of the heavy mode, where thin lines would break into dashes */
const softness = postprocessing ? 1 : 1.5
/**
 * How much of a pixel the pile or the gold covers, from the channel of the die that holds its distances, clipped `reach` meters from the edge either way.
 *
 * Closer than that reach, the distance is sharpened to an edge about one pixel wide. From farther away, the clipped distances the mip chain averaged are as good as the coverage itself, so one channel serves every distance and nothing has to be faded out.
 */
const coverage = (channel: Float, pixel: Float) => channel.sub(128 / 255).mul(pixel.reciprocal().mul(2 * reach / softness).max(1)).add(0.5).clamp(0, 1)

/**
 * A voided velvet brocaded with gold, like those Florence and Venice wove for walls of state: crimson pile left standing on a bare satin ground, an ogee net of trunks round great thistle leaves, every edge corded with loops of gold thread. A gold galloon is nailed along everything the hanging meets, its moldings, its corners and the casings of the arches, so nothing of it is cut off bare; over the cornice the satin is plain.
 *
 * The pile is dark seen straight on and lights up at a slant, so the walls change as one walks past them.
 */
export default class VoidedVelvetMaterial extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      name: 'Voided velvet',
      envMapIntensity: 0.3,
    })
    const {edge, foot, head, p, pixel, side} = wallLayout()
    const die = pixelField('velvetDie', {
      width,
      height,
      anisotropy,
      blank: [128, 128, 0, 0],
    })
    die.wrapS = MirroredRepeatWrapping
    // Raised until the lowest leaf stands on the galloon of the chair rail, which brings the highest up to that of the cornice.
    const uv = vec2(p.x.div(halfRepeat), p.y.sub(railTop).div(repeatHeight).add(0.2))
    const stamp = texture(die, uv).toVar()
    const braid = this.galloon(edge(), pixel)
    const above = float(head.lessThan(0)).toVar()
    const gilt = mix(coverage(stamp.b, pixel).mul(above.oneMinus()), braid.gold, braid.cover).toVar()
    const pile = coverage(stamp.a, pixel).mul(above.oneMinus()).mul(braid.cover.oneMinus()).toVar()
    // The mirrored half of the pattern rises the other way.
    const mirrored = uv.x.mod(2).lessThan(1).select(float(1), float(-1))
    const relief = mix(stamp.rg.sub(128 / 255).mul(2).mul(vec2(mirrored, 1)), braid.slope, braid.cover.max(above))
    const grain = pixelField('limeAndLeaf', {
      width: grainSize,
      height: grainSize,
      anisotropy,
      blank: [128, 128, 128, 128],
    })
    const at = p.add(modelPosition.xz)
    const wash = texture(grain, at.mul(0.173)).sub(0.5).toVar()
    const tuft = texture(grain, at.mul(1.31).add(wash.ba.mul(0.06))).sub(0.5).toVar()
    const fiber = texture(grain, at.mul(5.9)).sub(0.5).toVar()
    const streak = texture(grain, at.mul(vec2(5.7, 0.23))).a.sub(0.5).toVar()
    const near = visibleDetail(pixel, 0.0028).toVar()
    // The pile: brushed up in drifts, its tips catching the light and its depths none.
    const slant = normalViewGeometry.dot(positionViewDirection).abs().oneMinus().toVar()
    const crush = wash.b.mul(0.5).add(tuft.b.mul(0.24)).add(tuft.a.mul(0.2)).add(fiber.a.mul(0.75)).add(0.5).clamp().toVar()
    const nap = mix(color(hsl.integer(21, 90, 10)), color(hsl.integer(24, 91, 25)), crush).mul(slant.mul(slant).mul(0.9).add(1))
    // The satin: wine, smooth and a little darker where the pile stands over it.
    const warp = p.x.div(end).mul(tau)
    const lee = stamp.a.smoothstep(0.02, 0.5).mul(pile.oneMinus()).mul(above.oneMinus())
    const satin = mix(color(hsl.integer(8, 78, 6.5)), color(hsl.integer(13, 78, 12.5)), wash.b.mul(0.7).add(streak.mul(0.6)).add(0.5).clamp()).mul(warp.cos().mul(near).mul(0.16).add(1)).mul(lee.mul(-0.7).add(1))
    // The gold: rows of little loops, every other one shifted by half.
    const row = p.y.div(loop)
    const bead = vec2(p.x.div(loop).add(row.floor().mul(0.5)).fract(), row.fract()).sub(0.5).toVar()
    const crown = bead.dot(bead).mul(3.4).oneMinus().clamp()
    const thread = mix(float(0.72), crown.mul(0.62).add(0.42), near)
    const metal = mix(color(hsl.integer(66, 74, 45)), color(hsl.integer(82, 68, 70)), wash.b.mul(0.5).add(tuft.a.mul(0.5)).add(0.5).clamp()).mul(thread).mul(braid.cover.mul(0.3).add(1.2))
    const shade = this.shade(side.min(foot).min(head))
    this.colorNode = mix(mix(satin, nap, pile), metal, gilt).mul(shade)
    this.metalnessNode = gilt.mul(0.5)
    this.roughnessNode = mix(mix(float(0.5).add(streak.mul(0.16)), float(0.92), pile), tuft.a.mul(0.16).add(0.41), gilt).clamp(0.3, 1)
    // Dyed silk tints what it mirrors, where a white highlight would turn the wine khaki.
    this.specularColorNode = mix(color(hsl.integer(12, 80, 38)), color(0xFF_FF_FF), gilt)
    const velvety = pile.mul(gilt.oneMinus()).toVar()
    this.sheenNode = color(hsl.integer(23, 86, 32)).mul(crush.mul(0.8).add(0.12)).mul(velvety).mul(shade)
    this.sheenRoughnessNode = float(0.46)
    const weave = mix(vec2(warp.sin().mul(-0.13), 0), bead.mul(-0.7), gilt).mul(velvety.oneMinus()).mul(near)
    const brushed = mix(vec2(streak.mul(0.08), 0), tuft.rg.mul(0.42).add(fiber.rg.mul(0.5)).add(wash.rg.mul(0.2)), velvety)
    this.normalNode = slopeNormal(relief.mul(visibleDetail(pixel, 0.016)).add(weave).add(brushed))
    // The gold glows by the lamps alone; traced reflections would mirror the frames hung on it.
    this.mrtNode = new MaterialOutputsNode({metalrough: vec2(0, roughness)})
  }

  /** The gold braid along the border of the cloth, two cords with a lattice between them, and how much of a pixel it covers. */
  private galloon({along, distance, inward, width: span}: ReturnType<ReturnType<typeof wallLayout>['edge']>, pixel: Float) {
    const across = distance.sub(breadth / 2).toVar()
    const cover = insideBy(across.abs().sub(breadth / 2), span)
    const cords = across.abs().sub(breadth / 2 - 0.0062).toVar()
    // Diamonds with a pearl in each, 46 mm long.
    const cell = along.div(0.046).fract().sub(0.5).abs().mul(0.046).toVar()
    const diamond = cell.mul(0.7).add(across.abs().mul(0.72)).sub(0.0148)
    const pearl = vec2(cell, across).length().sub(0.0048)
    const spandrel = vec2(float(0.023).sub(cell), across.abs().sub(0.0135)).length().sub(0.0036)
    const coarse = insideBy(cords.abs().sub(0.0044), span).max(mix(float(0.52), bandBy(diamond, 0.0026, pixel).max(insideBy(pearl, pixel)).max(insideBy(spandrel, pixel)), visibleDetail(pixel, 0.011)).mul(insideBy(cords.add(0.0064), span)))
    return {
      cover: cover.toVar(),
      gold: coarse.toVar(),
      slope: inward.mul(across.sign()).mul(cords.div(0.0044).clamp(-1, 1)).mul(-0.9).mul(insideBy(cords.abs().sub(0.0044), span)),
    }
  }

  /** Less light reaches the cloth along its moldings, which the ambient occlusion of the heavy mode shows by itself in part. */
  private shade(distance: Float) {
    const dim = postprocessing ? 0.2 : 0.36
    return distance.smoothstep(0, 0.16).mul(dim).add(1 - dim)
  }
}
