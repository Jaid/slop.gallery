import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {color, exp, float, max, mix, mx_noise_float, normalView, positionWorld, select, vec2, vec3} from 'three/tsl'

import {bastionStone} from './bastion/index.ts'
import {castleStoneFinish} from './castleStone.ts'
import {heightNormal, inside, visibleDetail} from './filters.ts'
import PlanarMirrorMaterial from './PlanarMirrorMaterial.ts'

/** where the paving sank lower than all round it, so the water gathers there in a pool: round `center` in plan, in world x/z, `depth` meters deeper in its middle than `radius` meters out, beyond which it sank no more than anywhere else */
export type PavingPool = {
  center: readonly [x: number, z: number]
  depth: number
  radius: number
}

/** where the paving was laid higher than all round it, so the water keeps clear of it, like along a doorway onto another floor: along the line `from` `to` in plan, in world x/z, `height` meters higher there than `reach` meters off it */
export type PavingRise = {
  from: readonly [x: number, z: number]
  height: number
  reach: number
  to: readonly [x: number, z: number]
}

export type PuddledCastleStoneOptions = {
  /** the world height the paving lies level at, which the water stands on */
  level: number
  pools?: ReadonlyArray<PavingPool>
  /** whether the puddles mirror the passage (heavy mode) */
  reflections?: boolean
  rises?: ReadonlyArray<PavingRise>
}

type Float = Node<'float'>

/** how much of what it mirrors the water shows looking straight down at it: four times what clean water does, as a film of dirt rides on it */
const waterF0 = 0.08
/** how far the paving has settled over the centuries, in meters: into hollows a few meters across, and into dips within them */
const settling = {
  hollows: 0.016,
  dips: 0.006,
}
/** how much deeper one flag sits than another at most, in meters */
const seat = 0.004
/** how far under the height the paving lies level at the water stands, in meters: low enough to leave most of the paving dry */
const waterTable = 0.0052
/** the share of the stone’s relief that the water gets to fill, as grime packs the joints under it */
const reliefShare = 0.35
/** how high over the water the stone is still soaked at most, in meters */
const soak = 0.008
/** how much of the water’s own murk a meter of it would show, as the exponent of its falloff: half of it at 6 mm */
const murkiness = 120
const unit = (node: Float) => node.mul(0.5).add(0.5)

/**
 * The castle stone (see `castleStone`) as paving that water stands on: laid level at `level`, its flags have settled into broad hollows, each seated a little deeper or shallower than its neighbors, and water stands in the hollows up to one level, in puddles a few millimeters deep.
 *
 * A puddle’s shore follows the hollow it lies in, the edges of the flags that stand out of it and the stone’s own relief, and the water runs on along the joints beyond it. Round the shore the stone is soaked dark, and under the water it shows darker and murkier the deeper it lies. The water lies still: in heavy mode it mirrors the passage like water does, hardly looking down at it and all but wholly at a grazing angle, and otherwise it shows the lamps as sharp highlights of its own. Ramps climb out of it, where the paving sank lower than all round it, it gathers in a pool, and where it was laid higher, it keeps clear of it.
 *
 * Its mirror lies level at `level`. Away from the water, it shades exactly like `CastleStoneMaterial`.
 */
export default class PuddledCastleStoneMaterial extends PlanarMirrorMaterial {
  /** the world height the paving lies level at, which the water stands on and its mirror lies at */
  readonly level: number

  constructor({level, pools = [], reflections = true, rises = []}: PuddledCastleStoneOptions) {
    const stone = bastionStone()
    // Only the floor holds water, neither the slab’s sides nor its underside.
    const top = select(stone.floor, float(1), float(0))
    const point = positionWorld.xz
    const footprint = max(positionWorld.x.fwidth(), positionWorld.z.fwidth()).toVar('puddleFootprint')
    const settled = mx_noise_float(vec3(point.mul(0.34), 63.2)).mul(settling.hollows).add(mx_noise_float(vec3(point.mul(0.95), 4.1)).mul(settling.dips))
    // The flags’ seats blend into their average before the flags could shimmer.
    const seated = stone.random(11).sub(0.5).mul(seat).mul(visibleDetail(footprint, 0.25))
    let sunk: Float = float(0)
    for (const {center, depth, radius} of pools) {
      sunk = max(sunk, point.sub(vec2(...center)).length().smoothstep(0, radius).oneMinus().mul(depth))
    }
    for (const {from, height, reach, to} of rises) {
      const [startX, startZ] = from
      const run = vec2(to[0] - startX, to[1] - startZ)
      const offset = point.sub(vec2(startX, startZ))
      const distance = offset.sub(run.mul(offset.dot(run).div(run.dot(run)).clamp(0, 1))).length()
      sunk = sunk.sub(distance.smoothstep(0, reach).oneMinus().mul(height))
    }
    // how high the paving stands over the water, in meters: on a ramp ever higher, in a hollow less than nothing
    const above = positionWorld.y.sub(level - waterTable).add(settled).sub(sunk).add(seated).add(stone.height.mul(reliefShare)).toVar('puddleAbove')
    const water = inside(above).mul(top).toVar('puddleWater')
    const depth = above.negate().max(0)
    // The stone soaks the water up a little way over it, here further than there.
    const reach = unit(mx_noise_float(vec3(point.mul(2.3), 8.6))).mul(0.8).add(0.2).mul(soak)
    const soaked = max(water, above.div(reach).clamp(0, 1).smoothstep(0, 1).oneMinus().mul(top)).toVar('puddleSoaked')
    super(null, {
      ...castleStoneFinish,
      color: hsl.integer(0, 0, 100),
      reflection: reflections ? {
        strength: waterF0,
        grazingStrength: 1 - waterF0,
        loss: 0,
        mask: water,
      } : undefined,
    })
    // Soaked stone is darker and deeper in color, and the water over it murkier the deeper it stands.
    const murk = exp(depth.mul(-murkiness)).oneMinus().mul(water)
    this.colorNode = mix(stone.color.pow(soaked.mul(0.8).add(1)), color(hsl.integer(105, 22, 11)), murk)
    // Still water shows every lamp as a sharp highlight.
    this.roughnessNode = mix(stone.roughness.mul(soaked.mul(-0.35).add(1)), float(0.05), water)
    this.normalNode = mix(stone.normal ?? heightNormal(stone.height), normalView, water).normalize()
    this.level = level
  }
}
