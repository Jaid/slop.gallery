import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {color, dFdx, dFdy, float, mix, normalWorldGeometry, positionWorld, roughness, select, texture, vec2, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import sienna from '#src/lib/gallery/sienna.ts'
import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'
import MaterialOutputsNode from '#src/lib/rendering/MaterialOutputsNode.ts'

import {insideBy, slopeNormal, visibleDetail} from '../../filters.ts'
import pixelField from '../../pixelFields/index.ts'
import {studioEnvironment} from '../../studio.ts'
import {size as grainSize} from '../../vesper/limeAndLeaf.ts'
import wallLayout from '../wallLayout.ts'
import {depth, height, length, width} from './strata.ts'

type Float = Node<'float'>
type Point = Node<'vec3'>

const {postprocessing, surfaceAnisotropy: anisotropy} = graphicsProfile
/** the faults that broke the hill: which way each plane faces, how far from the middle of the room it passes, how far the beds slipped along it and half the width of the gold that healed it; laid so that both pass between the room’s pictures instead of behind them */
const faults = [
  {
    normal: [0.49, 1, 0.5],
    offset: 4.825,
    slip: 0.31,
    gold: 0.0125,
  },
  {
    normal: [-1.29, 1, 0.7],
    offset: -0.27,
    slip: -0.17,
    gold: 0.0072,
  },
] as const

/**
 * The room as a cut through the hill its pigment is dug from: beds of raw and burnt sienna, umber, green earth and lime, folded and faulted, with the two faults healed in gold. Nothing on it is a pattern laid along a wall. Every point looks up what lies at its place in the hill, so the beds and the gold run on round every corner and through the arch into the vestibule.
 */
export default class StrataMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({
      name: 'Siena strata',
      envMap: studioEnvironment,
      envMapIntensity: 0.3,
    })
    const {foot, head, pixel, side} = wallLayout()
    // in meters from the middle of the room’s floor
    const at: Point = positionWorld.sub(vec3(sienna.center[0], sienna.floorY, sienna.center[1])).toVar()
    const grain = pixelField('limeAndLeaf', {
      width: grainSize,
      height: grainSize,
      anisotropy,
      blank: [128, 128, 128, 128],
    })
    const along = select(normalWorldGeometry.x.abs().greaterThan(0.5), at.z, at.x).toVar()
    const flat = vec2(along, at.y)
    // The grain is turned out of the level, where its lattice would look woven.
    const turned = vec2(along.mul(0.8).add(at.y.mul(0.6)), at.y.mul(0.8).sub(along.mul(0.6)))
    const rough = texture(grain, flat.mul(0.11)).sub(0.5).toVar()
    const tooth = texture(grain, turned.mul(1.9)).sub(0.5).toVar()
    const sand = texture(grain, turned.mul(6.3)).sub(0.5).toVar()
    const fold = this.fold(at)
    let level: Float = at.y.add(fold)
    let gold: Float = float(0)
    let crease: Float = float(0)
    let bead: Node<'vec2'> = vec2(0)
    // what the way a fault faces comes to along the wall and up it
    const right = vec3(normalWorldGeometry.z, 0, normalWorldGeometry.x.negate())
    for (const {gold: half, normal, offset, slip} of faults) {
      const facing = vec3(...normal).normalize()
      const plane = at.dot(facing).sub(offset).add(at.x.mul(0.9).add(at.z.mul(0.7)).sin().mul(0.11)).add(at.y.mul(2.1).sub(at.x.mul(0.4)).sin().mul(0.05)).add(rough.b.mul(0.09)).add(tooth.b.mul(0.002)).toVar()
      level = level.add(plane.step(0).mul(slip)).add(plane.abs().mul(-7).exp().mul(plane.sign()).mul(slip * 0.16))
      const swell = rough.a.mul(1.1).add(tooth.a.mul(0.25)).add(1).clamp(0.35, 1.7)
      const cover = insideBy(plane.abs().sub(swell.mul(half)), pixel).toVar()
      gold = gold.max(cover)
      bead = bead.sub(vec2(facing.dot(right), facing.y).mul(plane.div(swell.mul(half)).clamp(-1, 1)).mul(cover))
      crease = crease.max(plane.abs().smoothstep(half, half * 3.4).oneMinus())
    }
    // The step across a fault would pick the coarsest mip along it, so the footprint is taken from the unbroken fold.
    const smooth = vec2(along.div(length), at.y.add(fold).div(depth)).toVar()
    const section = pixelField('strata', {
      width,
      height,
      anisotropy,
      color: true,
      blank: [126, 72, 40, 128],
    })
    const where = vec2(smooth.x, level.div(depth)).toVar()
    const read = (point: Node<'vec2'>) => texture(section, point).grad(dFdx(smooth), dFdy(smooth))
    const earth = read(where).toVar()
    // Hard beds stand a little out of the cut: how far the next texel up and along does tells the slope.
    const step = pixel.max(0.003).toVar()
    const rise = vec2(read(where.add(vec2(step.div(length), 0))).a, read(where.add(vec2(0, step.div(depth)))).a).sub(earth.a).div(step).mul(0.007)
    const veil = rough.b.mul(0.26).add(tooth.b.mul(0.12)).add(sand.a.mul(0.6)).add(1)
    // Over the cornice only a strip of the hill would be left, too narrow to read as one, so it is plastered with umber.
    const open = float(head.greaterThan(0)).toVar()
    gold = gold.mul(open)
    const leaf = color(hsl.integer(78, 76, 72)).mul(tooth.b.mul(0.2).add(sand.a.mul(0.2)).add(0.84))
    const shade = this.shade(side.min(foot).min(head))
    this.colorNode = mix(mix(color(hsl.integer(52, 24, 10)), earth.rgb.mul(0.82).mul(crease.mul(-0.5).add(1)), open).mul(veil), leaf, gold).mul(shade)
    this.metalnessNode = gold.mul(0.7)
    this.roughnessNode = mix(earth.a.mul(-0.2).add(0.93).add(sand.a.mul(0.1)), tooth.a.mul(0.2).add(0.47), gold).clamp(0.24, 1)
    const relief = rise.mul(visibleDetail(pixel, 0.03)).clamp(-0.7, 0.7)
    const grit = tooth.rg.mul(0.3).add(sand.rg.mul(0.62)).add(rough.rg.mul(0.08))
    this.normalNode = slopeNormal(relief.mul(open).add(grit).mul(gold.mul(-0.6).add(1)).add(bead.mul(open).mul(0.75)))
    // The gold reflects a studio instead of tracing the room, where it would mirror the frames hung on it.
    this.mrtNode = new MaterialOutputsNode({metalrough: vec2(0, roughness)})
  }

  /** How far the beds have been pushed up or down at a place in the hill: two long folds and the ripples on them. Plain waves, as nothing else is as cheap, each bent by another so none reads as one. */
  private fold(at: Point) {
    const bend = at.z.mul(0.31).add(at.y.mul(0.22)).sin().mul(0.9).toVar()
    const long = at.x.mul(0.42).add(at.z.mul(0.23)).add(bend).sin().mul(0.36)
    const cross = at.z.mul(0.58).sub(at.x.mul(0.19)).add(bend.mul(1.4)).add(1.3).sin().mul(0.2)
    const ripple = at.x.mul(1.37).add(at.z.mul(1.13)).add(long.mul(4)).sin().mul(0.05)
    return long.add(cross).add(ripple).toVar()
  }

  /** Less light reaches the earth along its moldings, which the ambient occlusion of the heavy mode shows by itself in part. */
  private shade(distance: Float) {
    const dim = postprocessing ? 0.24 : 0.4
    // A narrow shadow gap parts the earth from the wood, whose brown is close to its own.
    return distance.smoothstep(0, 0.2).mul(dim).add(1 - dim).mul(distance.smoothstep(0.002, 0.014).mul(0.6).add(0.4))
  }
}
