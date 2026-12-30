import type {Float, Point} from './OculusMaterial.ts'

import hsl from 'okhsl'
import {color, float, hash, mix, select, vec2, vec3} from 'three/tsl'

import {heightNormal, insideBy, visibleDetail} from '../filters.ts'
import OculusMaterial, {band, divisions, tie, turn} from './OculusMaterial.ts'

const lift = 2 * tie
const board = lift / 7
const key = (cell: Point) => cell.x.add(2048).mul(4096).add(cell.y).add(2048)
const tint = (seed: Float) => hash(seed).sub(0.5)

/** Silver-gray in situ concrete. Seven horizontal planks to a lift, ply under the decks, power-floated on top. */
export default class ShutteredConcreteMaterial extends OculusMaterial {
  constructor() {
    super('Silver shuttering')
    const {p, width, pixel, floor, threshold, wall} = this
    // Uneven curing, from the clouds left by evaporation to the sand in the paste.
    const wet = this.noise(turn(p).mul(0.016))
    const bloom = this.noise(p.mul(0.088).add(wet.rg.mul(0.026)))
    const silt = this.noise(turn(p).mul(0.41).add(bloom.rg.mul(0.037)))
    const grit = this.noise(p.mul(2.94).add(silt.rg.mul(0.021)))
    const dust = this.noise(turn(p).mul(8.7).add(grit.rg.mul(0.013)))
    const mottle = wet.r.mul(0.23).add(bloom.r.mul(0.19)).add(silt.g.mul(0.22)).add(grit.r.mul(0.37)).add(grit.b.mul(0.29)).add(dust.a.mul(0.26))
    const chalk = wet.g.mul(0.52).add(bloom.g.mul(0.42)).add(silt.r.mul(0.25))
    const sand = grit.g.mul(0.64).add(grit.a).add(silt.g.mul(0.26))
    const coarse = sand.smoothstep(0.25, 0.51).sub(sand.negate().smoothstep(0.3, 0.58)).mul(0.23)
    const paste = vec3(1).add(mottle).add(coarse).add(chalk.mul(vec3(0.36, 0.25, 0.13))).max(0.16)
    const nibs = silt.g.mul(0.00011).add(grit.a.mul(0.000046))
    const nick = grit.g.mul(0.0014).add(silt.r.mul(0.0015))
    // The margins of a pour have a ragged bleed line; the board joints are much finer. Vary the length and stagger independently in each course.
    const y = p.y.add(nick)
    const row = y.div(board).floor().add(200).toVar()
    const length = hash(row).mul(1.7).add(2)
    const along = p.x.add(hash(row.add(401)).mul(length)).div(length)
    const plank = row.mul(1024).add(along.floor()).toVar()
    const cross = y.div(board).fract().sub(0.5).mul(board)
    const gap = divisions(y, board)
    const end = along.fract().sub(0.5).abs().sub(0.5).mul(length).abs()
    const butt = band(end, 0.0017, width.x).max(band(threshold, 0.004, pixel))
    const fin = band(gap, 0.002, width.y)
    const margin = gap.smoothstep(0, 0.014).oneMinus().mul(visibleDetail(width.y, 0.045))
    const joint = divisions(y, lift)
    const breakLine = band(joint, 0.004, width.y)
    const bleed = joint.smoothstep(0, 0.042).oneMinus().mul(bloom.g.add(0.45)).mul(visibleDetail(width.y, 0.11))
    const cast = tint(y.div(lift).floor().add(51)).mul(0.22).add(tint(plank).mul(0.29).mul(visibleDetail(width.y, board)))
    // Rough-sawn grain printed in reverse. The fibers flow around an occasional knot, compressed on its shoulders.
    const seed = hash(plank.add(509)).mul(11)
    const knot = vec2(along.fract().sub(hash(plank.add(937)).mul(0.7)).sub(0.15).mul(length).mul(0.34), cross.add(tint(plank.add(337)).mul(board)))
    const radius = knot.length()
    const shoulder = radius.smoothstep(0.008, 0.064).oneMinus().mul(hash(plank.add(51)))
    const bend = shoulder.mul(knot.y).mul(-0.74).add(bloom.g.mul(0.012))
    const print = vec2(p.x, p.y.add(bend)).mul(vec2(0.056, 1.15)).add(seed)
    const grain = this.noise(print)
    const splinter = this.noise(print.mul(vec2(2.3, 3.8)).add(grain.r.mul(0.006)))
    const wood = grain.g.mul(0.32).add(splinter.r.mul(0.37)).add(grain.a.mul(0.13)).sub(shoulder.mul(0.16))
    const chatter = silt.r.mul(0.8).add(1)
    const shadow = breakLine.mul(0.62).add(bleed.mul(0.27))
    const shutter = cast.add(wood).sub(margin.mul(0.13)).add(fin.mul(0.37).mul(breakLine.oneMinus())).sub(butt.mul(0.37)).sub(shadow)
    const ridge = gap.smoothstep(0, 0.004).oneMinus().mul(0.00076).mul(chatter)
    const cuts = end.smoothstep(0, 0.003).mul(0.00065).add(joint.smoothstep(0.002, 0.007).mul(0.0014))
    const impression = wood.mul(0.00038).add(ridge).add(cuts)
    // Form ties: a chalky ring, a chamfer catching light and a recessed mortar plug, rather than a black dot.
    const axis = p.div(tie).fract().sub(0.5).mul(tie)
    const r = axis.length().add(nick.mul(0.4))
    const close = visibleDetail(pixel, 0.052)
    const socket = insideBy(r.sub(0.021), pixel).mul(close)
    const plug = insideBy(r.sub(0.014), pixel).mul(close)
    const lip = band(r.sub(0.022), 0.0016, pixel).mul(close)
    const shade = axis.y.div(tie * 0.034).clamp(-1, 1)
    const halo = r.smoothstep(0.021, 0.05).oneMinus().mul(chatter).mul(close)
    const cone = socket.sub(plug).mul(shade.mul(0.24).add(0.51)).add(plug.mul(0.38)).sub(lip.mul(0.18)).sub(halo.mul(0.08))
    // One air pocket per occupied cell, ever so slightly out of round. Keep both its size and its center away from the adjacent cells.
    const cell = p.div(0.038)
    const id = key(cell.floor())
    const pocket = cell.fract().sub(0.5).sub(vec2(tint(id), tint(id.add(9137))).mul(0.74)).mul(0.038)
    const size = hash(id.add(31_003)).pow(4).mul(0.0033).add(0.00065)
    const voids = pocket.mul(vec2(1, 1.16)).length().add(nick.mul(0.19)).div(size)
    const hole = voids.smoothstep(0.36, 1.2).oneMinus().mul(hash(id.add(943)).smoothstep(0.57, 0.94)).mul(visibleDetail(pixel, size.mul(2.7)))
    const wallTone = shutter.mul(socket.oneMinus()).add(1).mul(cone.oneMinus()).mul(hole.mul(-0.44).add(1))
    const recess = r.smoothstep(0.013, 0.023).oneMinus().mul(close).mul(0.004)
    const wallHeight = impression.mul(visibleDetail(pixel, 0.022)).sub(recess).sub(hole.mul(0.00065))
    // Two passes of a floating pan. Either pass can erase part of the one underneath; the polish survives best at the blade tips.
    const sweep = (q: Point) => {
      const center = key(q.floor())
      const travel = vec2(tint(center.add(35)), tint(center.add(7727)))
      const delta = q.fract().sub(0.5).add(travel.mul(0.21))
      const d = delta.length()
      const blades = delta.dot(travel).add(wet.r.mul(0.14)).smoothstep(-0.1, 0.09)
      const arc = this.noise(vec2(d.mul(1.05).add(bloom.g.mul(0.012)), q.x.mul(0.063).add(hash(center))))
      return arc.r.mul(1.39).add(arc.b.mul(0.4)).mul(blades).mul(d.smoothstep(0.04, 0.15)).mul(d.smoothstep(0.31, 0.395).oneMinus())
    }
    const burnish = mix(sweep(p.mul(0.51)), sweep(turn(p).mul(0.46).add(0.37)), wet.g.add(0.5)).add(chalk.mul(0.74))
    const cutX = divisions(p.x, 2.4).add(nick)
    const cutZ = divisions(p.y, 2.4).add(nick)
    const cut = band(cutX, 0.003, width.x).max(band(cutZ, 0.003, width.y)).max(band(threshold.add(nick), 0.004, pixel))
    const wear = cutX.min(cutZ).min(threshold).smoothstep(0, 0.017).oneMinus().mul(visibleDetail(pixel, 0.05))
    const pour = tint(key(p.div(2.4).floor()))
    const slab = burnish.mul(0.44).add(pour.mul(0.24)).add(wear.mul(0.24)).add(1).mul(cut.mul(-0.74).add(1))
    const floorHeight = bloom.r.mul(0.0007).add(burnish.mul(0.00037)).sub(cutX.min(cutZ).smoothstep(0.001, 0.006).oneMinus().mul(0.0016).mul(visibleDetail(pixel, 0.02)))
    // The soffit keeps the broad sheet marks of the supporting ply.
    const seam = band(divisions(p.x, 2.4), 0.0024, width.x).max(band(divisions(p.y, 1.2), 0.0024, width.y))
    const panel = tint(key(p.div(vec2(2.4, 1.2)).floor())).mul(0.24).sub(seam.mul(0.56)).add(1)
    const tone = select(wall, wallTone, select(floor, slab, panel))
    const cement = select(floor, color(hsl.integer(206, 4, 44)), color(hsl.integer(228, 3, 53)))
    this.colorNode = cement.mul(tone.max(0.12)).mul(paste)
    this.roughnessNode = select(floor, float(0.52).add(burnish.mul(0.23)).add(cut.mul(0.29)), float(0.82)).add(grit.g.mul(0.16)).clamp(0.34, 1)
    const relief = select(wall, wallHeight, select(floor, floorHeight, seam.mul(-0.0012)))
    this.normalNode = heightNormal(relief.add(nibs).mul(visibleDetail(pixel, 0.08)))
  }
}
