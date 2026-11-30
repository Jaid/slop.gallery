import type {FloorOrigin} from './cutFloor.ts'

import hsl from 'okhsl'
import {color, float, hash, mix, mx_noise_float, select, vec2, vec3} from 'three/tsl'

import {heightNormal, insideBy, visibleDetail} from '../filters.ts'
import PlanarMirrorMaterial from '../PlanarMirrorMaterial.ts'
import {turn} from '../sdf.ts'
import {cutFloor, floorPixel, floorPoint, strip} from './cutFloor.ts'

/** Waxed Versailles panels: a diagonal basket of oak battens, the square pockets filled with walnut, inside a mitered frame with pegged corners. */
export default class ParquetFloorMaterial extends PlanarMirrorMaterial {
  constructor(origin: FloorOrigin, reflections: boolean) {
    const side = 1.04
    const rail = 0.061
    const pitch = 0.205
    const halfBatten = 0.028
    const p = floorPoint(origin)
    const pixel = floorPixel()
    const panel = cutFloor(p, side, side)
    const d = turn(panel.local, Math.PI / 4)
    const grid = d.div(pitch).add(0.5)
    const id = grid.floor()
    const l = grid.fract().sub(0.5).mul(pitch)
    const a = l.x.abs().sub(halfBatten)
    const b = l.y.abs().sub(halfBatten)
    // At a crossing the winner continues uninterrupted; half a cell away the same batten passes under its neighbor.
    const xWins = id.x.add(id.y).mul(0.5).fract().lessThan(0.25)
    const top = select(xWins, a, b)
    const under = select(xWins, b, a)
    const onX = a.lessThan(0).and(b.greaterThanEqual(0).or(xWins))
    const battenEdge = top.abs().min(under.abs().max(top.negate()))
    const band = insideBy(a.min(b), pixel)
    const frame = insideBy(panel.edge.sub(rail), pixel)
    const ax = panel.local.abs()
    const miter = ax.x.sub(ax.y)
    const vertical = miter.greaterThan(0)
    const frameUv = select(vertical, panel.local.yx, panel.local)
    const frameId = select(vertical, panel.local.x.sign(), panel.local.y.sign().add(4))
    const fieldUv = select(onX, d.yx, d)
    // Each pocket and each continuous rail gets its own cut through the timber.
    const pocketId = d.div(pitch).floor()
    const battenId = select(onX, id.x.mul(3), id.y.mul(3).add(1))
    const cut = select(frame.greaterThan(0.5), frameId.add(100), select(band.greaterThan(0.5), battenId, pocketId.x.add(pocketId.y.mul(11)).add(200)))
    const key = panel.roll(1).mul(50_000).floor().add(cut).add(600)
    const phase = hash(key).mul(59)
    const pocketUv = select(hash(key.add(383)).lessThan(0.5), d, d.yx)
    const timber = select(frame.greaterThan(0.5), frameUv, select(band.greaterThan(0.5), fieldUv, pocketUv))
    const figure = mx_noise_float(vec3(timber.mul(vec2(2.1, 10)), phase))
    const ringPhase = timber.y.mul(290).add(figure.mul(6)).add(phase)
    const rings = mix(float(0.31), ringPhase.cos().mul(0.5).add(0.5).pow(3), visibleDetail(pixel, 0.02))
    const pores = mx_noise_float(vec3(timber.mul(vec2(17, 410)), phase)).mul(visibleDetail(pixel, 0.006))
    const fleck = mx_noise_float(vec3(timber.mul(vec2(70, 320)), phase.add(13))).smoothstep(0.38, 0.7).mul(visibleDetail(pixel, 0.008))
    const oak = mix(color(hsl.integer(62, 58, 47)), color(hsl.integer(72, 54, 61)), hash(key.add(1717)))
    const walnut = mix(color(hsl.integer(47, 44, 36)), color(hsl.integer(58, 48, 47)), hash(key.add(2711)))
    const jointDistance = panel.edge.min(panel.edge.sub(rail).abs()).min(select(frame.greaterThan(0.5), miter.abs().mul(Math.SQRT1_2), battenEdge))
    const joint = strip(jointDistance, 0.00055, pixel)
    super(null, {
      color: hsl.integer(0, 0, 100),
      roughness: 0.42,
      reflection: reflections ? {
        strength: 0.035,
        grazingStrength: 0.22,
        loss: 3,
        mask: joint.oneMinus(),
      } : undefined,
    })
    this.name = 'Versailles parquet'
    const grain = figure.mul(0.16).sub(rings.mul(0.25)).add(pores.mul(0.13)).add(1.07)
    const pegRadius = ax.sub(vec2(side / 2 - rail * 0.5)).length()
    const peg = insideBy(pegRadius.sub(0.0075), pixel).mul(visibleDetail(pixel, 0.025))
    const wood = mix(walnut, oak.mul(fleck.mul(0.32).add(1)), band.max(frame)).mul(grain)
    const endGrain = color(hsl.integer(58, 47, 39)).mul(pegRadius.mul(1800).cos().mul(visibleDetail(pixel, 0.005)).mul(0.15).add(1))
    this.colorNode = mix(mix(wood, color(hsl.integer(43, 30, 24)), joint), endGrain, peg)
    this.roughnessNode = float(0.41).add(rings.mul(0.08)).add(pores.mul(0.05)).add(joint.mul(0.28))
    this.normalNode = heightNormal(jointDistance.smoothstep(0, 0.003).mul(0.0008).sub(rings.mul(0.00014)).add(pores.mul(0.00016)))
  }
}
