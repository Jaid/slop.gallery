import type {FloorOrigin} from './layout.ts'
import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {array, atan, color, float, mix, mx_cell_noise_vec3, mx_noise_float, select, vec2, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, insideBy, visibleDetail} from '../filters.ts'
import {floorPlane, tileAt} from './layout.ts'

const radius = 0.84
const span = radius * Math.sqrt(3)
const rise = radius / 2
const stonesPerCourse = [1, 2, 3, 5, 8, 11, 14]
const courses = stonesPerCourse.length
const course = radius / courses
/** The centers sit on a triangular lattice. A 120° arc ends at the crowns of its two neighbors in the preceding row. Only that row or the current one can own the point. */
function fanAt(p: Node<'vec2'>) {
  const row = p.y.div(rise).floor()
  const at = (y: Node<'float'>) => {
    const column = p.x.div(span).sub(y.mul(0.5).fract())
    const x = column.round()
    return {
      id: vec2(x, y),
      local: vec2(column.sub(x).mul(span), p.y.sub(y.mul(rise))),
    }
  }
  const front = at(row)
  const back = at(row.sub(1))
  const inBack = back.local.dot(back.local).lessThan(radius ** 2)
  return {
    id: select(inBack, back.id, front.id),
    local: select(inBack, back.local, front.local),
  }
}

/** Split porphyry setts in overlapping scallops. Wedge-shaped stones follow each course, with a pale granite course picking out the lip of each fan. */
export default class FanSettFloorMaterial extends MeshStandardNodeMaterial {
  constructor(origin: FloorOrigin) {
    super({roughness: 0.84})
    this.name = 'Fan-laid porphyry'
    const {pixel, point} = floorPlane(origin)
    const {id, local} = fanAt(point)
    const r = local.length()
    const ring = r.div(course).floor().min(courses - 1)
    const middle = ring.add(0.5).mul(course)
    const angle = atan(local.x, local.y.max(0.00001))
    // Fit whole stones between the scalloped flanks, rather than cutting slivers off a regular polar grid at its ends. By the cosine rule the flank angle grows from 30° at the tip to 60° at the rim.
    const halfAngle = r.div(2 * radius).asin().add(Math.PI / 6)
    const count = array(stonesPerCourse.map(n => float(n))).element(ring.toInt())
    const across = angle.div(halfAngle).mul(0.5).add(0.5).clamp(0, 1).mul(count)
    const index = across.floor().min(count.sub(1))
    const block = mx_cell_noise_vec3(vec3(id, ring.mul(32).add(index)))
    const width = r.mul(halfAngle).mul(2).div(count)
    const lateral = across.sub(index).sub(0.5).mul(width)
    const side = width.mul(0.5).sub(lateral.abs())
    const radial = float(course / 2).sub(r.sub(middle).abs())
    // Clip this stone against the scalloped backs of the two fans below it, so both sides of that joint show mortar.
    const scallop = vec2(float(span / 2).sub(local.x.abs()), local.y.add(rise)).length().sub(radius)
    const edges = vec2(radial.min(scallop), side)
    const corner = 0.01
    const chipped = mx_noise_float(point.mul(64)).mul(visibleDetail(pixel, 0.016))
    const inset = edges.x.min(edges.y).sub(corner).max(0).add(corner).sub(vec2(corner).sub(edges).max(0).length()).add(chipped.mul(0.0022))
    const bed = mix(float(0.1), insideBy(inset.sub(0.003), pixel), visibleDetail(pixel, course))
    const grain = mx_noise_float(point.mul(230)).mul(visibleDetail(pixel, 1 / 230))
    const porphyry = mix(color(hsl.integer(331, 13, 30)), color(hsl.integer(33, 30, 49)), block.x)
    const granite = mix(color(hsl.integer(76, 9, 50)), color(hsl.integer(80, 15, 65)), block.x)
    const sawn = select(ring.equal(courses - 1), granite, porphyry).mul(block.y.mul(0.13).add(chipped.mul(0.16)).add(grain.mul(0.14)).add(0.93))
    // Small angular feldspars split across the sawn face. Each crystal fits entirely within its scatter cell.
    const fleck = tileAt(point, 0.006)
    const mineral = mx_cell_noise_vec3(fleck.id)
    const p = fleck.local.sub(mineral.xy.sub(0.5).mul(0.002))
    const axis = mineral.z.mul(Math.PI)
    const direction = vec2(axis.cos(), axis.sin())
    const crystal = p.dot(direction).abs().sub(0.0016).max(p.dot(vec2(direction.y.negate(), direction.x)).abs().sub(0.00065))
    const feldspar = insideBy(crystal, pixel).mul(mineral.x.smoothstep(0.36, 0.92)).mul(visibleDetail(pixel, 0.006))
    const face = mix(sawn, color(hsl.integer(81, 15, 70)), feldspar.mul(0.53))
    const sand = color(hsl.integer(66, 11, 38)).mul(grain.mul(0.32).add(chipped.mul(0.11)).add(1))
    this.colorNode = mix(face, sand, bed)
    this.roughnessNode = mix(block.z.mul(0.14).add(0.64).sub(feldspar.mul(0.07)), float(0.96), bed)
    const tilt = r.sub(middle).mul(block.x.sub(0.5)).add(lateral.mul(block.y.sub(0.5))).mul(0.067)
    const crown = inset.smoothstep(0.002, 0.013).mul(tilt.add(block.z.mul(0.002)).add(0.0055))
    this.normalNode = heightNormal(crown.mul(visibleDetail(pixel, 0.046)).add(chipped.mul(0.00055)).add(grain.mul(0.00018)))
  }
}
