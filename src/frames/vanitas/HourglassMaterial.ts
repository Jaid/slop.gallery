import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {color, float, mix, mx_noise_float, normalLocal, normalView, positionViewDirection, time, uniformArray, vec2, vec3} from 'three/tsl'
import {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {insideBy} from '#src/lib/materials/filters.ts'
import moving from '#src/lib/materials/moving.ts'

import {ornamentMember} from '../lib/frameGeometry.ts'
import {footprintOf} from '../lib/materials/carving.ts'
import {frameSurface} from '../lib/materials/frameAttributes.ts'
import frameStudio from '../lib/materials/frameStudio.ts'
import {gravity, leap} from './leap.ts'

type Float = Node<'float'>
type Vec2 = Node<'vec2'>

/** how many seconds there are from one landing to the next */
const period = 14
/** when the stream sets in after a landing and when the last grain leaves, long enough before the next leap to notice */
const pouring = {
  from: 0.13,
  to: period - leap.touchdown - 0.45,
}
/** how high the sand would stand in a full bulb if it lay level, over the waist and over the floor, and how steep it lies above, where it sinks into a funnel, and below, where it heaps up */
const level = {
  above: 0.305,
  below: 0.255,
  funnel: 0.341,
  heap: 0.62,
}

/**
 * An hourglass made by `hourglass` that turns itself over with the {@link leap}, whenever its sand has run out. It stands upright at any scale, which its `openingHalf` tells, `cavity` tells how far in front of the frame’s middle its own middle stands and `reach` by which share of the period it is ahead.
 *
 * A cycle begins with the landing: from there on, the bulb that comes down on top is the upper one. The whole looks the same standing on either end, so only the sand has to change over.
 */
export default class HourglassMaterial extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      envMap: frameStudio,
      envMapIntensity: 1.1,
      clearcoatRoughness: 0.06,
    })
    const surface = frameSurface()
    const {cavity: depth, member, openingHalf: size, plane, position: p, reach: ahead} = surface
    const isGlass = member.sub(ornamentMember).abs().lessThan(0.5)
    const poses = uniformArray<'vec4'>(leap.poses, 'vec4')
    /** seconds since the last landing, and how long the next leap has been going on, or the one that has just landed */
    const cycle = (seconds: Float) => {
      const since = seconds.div(period).add(ahead).fract().mul(period)
      const landed = since.lessThan(period / 2)
      return {
        landed,
        leaping: since.sub(landed.select(float(0), float(period))).add(leap.touchdown),
        since,
      }
    }
    this.positionNode = moving((seconds, now) => {
      const {landed, leaping} = cycle(seconds)
      const at = leaping.mul(leap.rate).clamp(0, leap.poses.length - 1.001).toVar()
      const pose = mix(poses.element(at.floor().toInt()), poses.element(at.floor().add(1).toInt()), at.fract()).toVar()
      const angle = pose.z.sub(landed.select(float(Math.PI), float(0)))
      const [c, s] = [angle.cos().toVar(), angle.sin().toVar()]
      const turned = (q: Vec2) => vec2(q.x.mul(c).sub(q.y.mul(s)), q.y.mul(c).add(q.x.mul(s)))
      // What gets shorter gets wider.
      const slim = pose.w.inverseSqrt().toVar()
      if (now) {
        const leaning = turned(vec2(normalLocal.x.div(slim), normalLocal.y.div(pose.w)))
        normalLocal.assign(vec3(leaning, normalLocal.z.div(slim)).normalize())
      }
      const middle = p.xy.sub(plane.mul(size))
      return vec3(middle.add(turned(plane.mul(vec2(slim, pose.w))).add(pose.xy).mul(size)), p.z.sub(depth).mul(slim).add(depth))
    })
    const pixel = footprintOf(surface).div(size)
    const {x, y} = plane
    const {landed, leaping, since} = cycle(time)
    const out = x.abs()
    const gone = since.sub(pouring.from).div(pouring.to - pouring.from).clamp().toVar('sandGone')
    // The upper bulb: a funnel that sinks. Right after the landing the sand still hangs where the turn has pressed it and falls onto the waist.
    const fallen = since.mul(since).mul(gravity / 2)
    const funnel = gone.oneMinus().max(0).pow(0.42).mul(level.above).add(out.mul(level.funnel)).sub(0.03)
    const hanging = float(0.426 - level.below).sub(out.sub(0.09).mul(0.2)).sub(fallen)
    const above = y.sub(funnel.max(float(0.44).sub(fallen))).max(hanging.sub(y)).max(y.negate()).max(gone.sub(0.995).mul(100))
    // The lower one: a heap that grows, and that the turn presses hollow while it is in the air, where nothing else pulls at it.
    const pressed = landed.select(float(0), leaping.smoothstep(leap.liftoff, leap.liftoff + 0.12))
    const heap = gone.max(0).pow(0.62).mul(level.below).sub(0.461).add(gone.smoothstep(0, 0.04).mul(0.035)).sub(out.sub(0.09).mul(mix(float(level.heap), float(-0.2), pressed)))
    const below = y.sub(heap).max(y)
    // The stream has a first grain and a last one, and both fall.
    const head = since.sub(pouring.from).max(0)
    const tail = since.sub(pouring.to).max(0)
    const stream = out.sub(0.0065).max(y.add(tail.mul(tail).mul(gravity / 2))).max(head.mul(head).mul(-gravity / 2).sub(y)).max(float(-0.41).sub(y)).max(landed.or(leaping.lessThan(0)).select(float(-1), float(1)))
    const inside = insideBy(above.min(below).min(stream), pixel)
    const grain = mx_noise_float(vec3(x, y.add(since.mul(0.65).mul(insideBy(stream, pixel))), 0).mul(130)).mul(0.5).add(0.5)
    const facing = normalView.dot(positionViewDirection).abs()
    const rim = facing.oneMinus().pow(2.4)
    const waist = y.abs().smoothstep(0.1, 0)
    const amber = mix(color(hsl.integer(62, 72, 52)), color(hsl.integer(80, 72, 78)), grain)
    const dark = mix(color(hsl.integer(240, 20, 10)), color(hsl.integer(226, 24, 34)), rim)
    this.colorNode = isGlass.select(mix(dark, amber, inside), color(hsl.integer(56, 60, 30)).rgb)
    this.emissiveNode = isGlass.select(amber.mul(inside).mul(0.14).add(color(hsl.integer(222, 20, 74)).mul(rim.add(waist.mul(0.1))).mul(0.12)), vec3(0))
    this.roughnessNode = isGlass.select(inside.mul(0.4).add(0.08), float(0.4))
    this.clearcoatNode = isGlass.select(float(1), float(0.15))
  }
}
