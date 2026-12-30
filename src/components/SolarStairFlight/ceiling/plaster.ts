import type {Vec3} from '#src/lib/gallery/types.ts'
import type {Surface, Vertex} from './Joinery.ts'
import type {Plan, Run} from './plan.ts'
import type {Node} from 'three/webgpu'

import {atan, color, float, max, min, mix, mx_noise_float, positionWorld, vec2} from 'three/tsl'

import {heightNormal, line, visibleDetail} from '#src/lib/materials/filters.ts'

import {detail, Finish} from './Finish.ts'

const cream = 0xF9_F1_DE
const chalk = 0xDF_C8_A6
const biscuit = 0xC2_9B_75
const shadow = 0x87_62_47
const gilt = {brass: 0xEC_B4_63}
const bronze = {brass: 0x85_4E_20}
const fieldDrop = 0.112

type Scalar = Node<'float'>
/** The plasterer used two templates: a double rule returning around a quarter circle, and a daisy pressed into wet gesso. Every unlit bay has a smaller cousin of the lamp rose. */
export function material() {
  const plaster = new Finish('Marguerite · lime and gesso')
  const local = detail()
  const p = positionWorld
  const pixel = local.xy.fwidth().length()
  const soft = visibleDetail(pixel, 0.032)
  const fine = visibleDetail(pixel, 0.009)
  const noise = (frequency: number) => mx_noise_float(p.xz.mul(frequency))
  const strokes = mx_noise_float(vec2(p.x.add(p.z).mul(1.7), p.z.sub(p.x).mul(4)).add(noise(5).mul(0.13)))
  const bloom = noise(2.2).mul(0.13).add(strokes.smoothstep(-0.2, 0.07).sub(0.5).mul(0.07))
  const sand = noise(42).mul(soft).add(noise(161).mul(fine))
  const trowel = noise(12).mul(0.076).add(sand.mul(0.075))
  const wash = bloom.add(trowel).add(1)
  const corner = local.zw.sub(local.xy.abs())
  const edge = min(corner.x, corner.y)
  const q = corner.sub(0.087)
  const rule = min(edge.sub(0.087), q.length().sub(0.164))
  const bead = (offset: Scalar, radius: number) => offset.abs().smoothstep(0, radius).oneMinus().mul(visibleDetail(pixel, radius * 1.36))
  const ruleRelief = bead(rule, 0.014).add(bead(rule.sub(0.033), 0.008))
  const pin = corner.sub(0.103).length()
  const boss = bead(pin.sub(0.039), 0.009).add(bead(pin, 0.032))
  const leaf = max(line(rule, 0.0035), line(rule.sub(0.033), 0.0016)).max(pin.smoothstep(0.018, 0.025).oneMinus())
  const r = local.xy.length()
  const angle = atan(local.y, local.x)
  const fold = angle.mul(12).cos().mul(0.5).add(0.5)
  const petal = fold.max(0).pow(0.72).mul(r.smoothstep(0.045, 0.1)).mul(r.smoothstep(fold.mul(0.025).add(0.117), fold.mul(0.042).add(0.16)).oneMinus())
  const daisy = petal.mul(1.4).add(bead(r.sub(0.048), 0.012)).add(bead(r, 0.043)).add(bead(r.sub(0.222), 0.01))
  const giltLine = max(leaf, line(r.sub(0.235), 0.0025)).max(r.smoothstep(0.024, 0.031).oneMinus())
  const relief = ruleRelief.add(boss).add(daisy)
  const shade = edge.smoothstep(0, 0.085).mul(0.38).add(0.62).sub(bead(rule.add(0.014), 0.013).mul(0.24))
  const recess = r.smoothstep(0.035, 0.066).mul(r.smoothstep(0.135, 0.197).oneMinus()).mul(petal.oneMinus())
  const lime = mix(color(0xF3_E6_D7), color(cream), relief.clamp()).mul(wash).mul(shade).mul(recess.mul(-0.3).add(1))
  const tint = mix(lime, color(0xB1_79_39), giltLine)
  plaster.colorNode = tint
  plaster.emissiveNode = tint.mul(0.105)
  plaster.roughnessNode = float(0.83).sub(giltLine.mul(0.3)).sub(bloom.mul(0.55))
  plaster.metalnessNode = giltLine.mul(0.52)
  plaster.normalNode = heightNormal(relief.mul(0.0065).add(sand.mul(0.00042)).add(bloom.mul(0.005)))
  return plaster
}

export function build({doorway, runs, walls}: Plan, field: Surface, frame: Surface, glass: Surface) {
  if (doorway) {
    frame.lintel(doorway, 0.16, chalk)
  }
  frame.crown(walls, [
    [0.099, 0.329, shadow],
    [0.131, 0.329, chalk],
    [0.14, 0.322, cream],
    [0.14, 0.309, biscuit],
    [0.132, 0.302, chalk],
    [0.132, 0.285, cream],
    [0.138, 0.267, cream],
    [0.151, 0.248, chalk],
    [0.17, 0.233, chalk],
    [0.19, 0.227, shadow],
    [0.19, 0.216, gilt],
    [0.204, 0.213, cream],
    [0.226, 0.2, biscuit],
    [0.232, 0.174, shadow],
    [0.232, 0.102],
  ])
  for (const run of runs) {
    const {panel, lamp} = run
    for (const bay of bays(run)) {
      // Make room for the wall cap on the four outer edges only. Along a shared edge two half sections form one rib.
      const rim = 0.13
      const {width: w, depth: d} = bay
      const [x, , z] = bay.point(0, 0, 0)
      const [x2, , z2] = bay.point(w, d, 0)
      const [left, , top] = panel.point(0, 0, 0)
      const [right, , bottom] = panel.point(panel.width, panel.depth, 0)
      const west = x === left ? rim : 0
      const north = z === top ? rim : 0
      const inner = bay.cut(west, north, w - west - (Math.abs(x2 - right) < 1e-5 ? rim : 0), d - north - (Math.abs(z2 - bottom) < 1e-5 ? rim : 0))
      frame.surround(inner, [
        [0, 0.174, cream],
        [0.036, 0.174, chalk],
        [0.045, 0.17, chalk],
        [0.05, 0.162, biscuit],
        [0.05, 0.153, shadow],
        [0.058, 0.15, cream],
        [0.069, 0.15, chalk],
        [0.078, 0.144, chalk],
        [0.086, 0.132, cream],
        [0.101, 0.123, biscuit],
        [0.11, fieldDrop],
      ])
      // Meters to the middle of the field and the two half extents, for both templates.
      const {width, depth, point} = inner.inset(0.11)
      const at = (u: number, v: number): Vertex => [...point(u, v, fieldDrop), u - width / 2, v - depth / 2, width / 2, depth / 2]
      field.face(0xFF_FF_FF, at(0, 0), at(width, 0), at(width, depth), at(0, depth))
    }
    frame.surround(panel, [
      [0, 0.16, shadow],
      [0.008, 0.168, biscuit],
      [0.016, 0.172, cream],
      [0.052, 0.172, chalk],
      [0.06, 0.165, biscuit],
      [0.069, 0.165, chalk],
      [0.075, 0.174, cream],
      [0.13, 0.174],
    ])
    if (lamp) {
      rose(lamp, frame, glass)
    }
  }
}

/** Keep the wider middle bay of the long passage, with a lamp over the middle of every occupied bay. */
function bays({id, panel, lamp}: Run) {
  const {width: w, depth: d} = panel
  switch (id) {
    case 'landing': {
      const split = 2 * (lamp![0] - panel.point(0, 0, 0)[0]) - w
      return [panel.cut(0, 0, split, d), panel.cut(split, 0, w - split, d)]
    }
    case 'back': { return [panel.cut(0, 0, w / 4, d), panel.cut(w / 4, 0, w / 2, d), panel.cut(3 * w / 4, 0, w / 4, d)] }
    case 'west': { return panel.divide(3, 3) }
    case 'east': case 'corner': { return panel.divide(1, 3) }
    case 'crossing': { return panel.divide(3, 1) }
    case undefined: { return w > d ? panel.divide(Math.ceil(w / 2.5), 1) : panel.divide(1, Math.ceil(d / 2.5)) }
    default: { return [panel] }
  }
}
function rose(center: Vec3, frame: Surface, glass: Surface) {
  // The pierced-looking scallops run out to a plain outer torus. All three courses meet at the same radius.
  frame.turn(center, 48, [
    [0.55, fieldDrop, biscuit],
    [0.538, 0.125, cream],
    [0.526, 0.134, chalk],
    [0.512, 0.126, biscuit],
    [0.495, 0.126],
  ])
  frame.turn(center, 48, [
    [0.495, 0.126, chalk],
    [0.454, 0.135, cream],
    [0.434, 0.162, chalk],
    [0.412, 0.16, cream],
    [0.315, 0.138],
  ], (radius, angle) => radius + (radius > 0.32 && radius < 0.49 ? 0.031 * Math.cos(angle * 8) : 0))
  frame.turn(center, 48, [
    [0.315, 0.138, bronze],
    [0.31, 0.153, gilt],
    [0.303, 0.16, bronze],
    [0.279, 0.162, 0x4B_29_15],
    [0.263, 0.191, gilt],
    [0.27, 0.204, bronze],
    [0.261, 0.213, gilt],
    [0.239, 0.213],
  ])
  glass.turn(center, 48, [
    [0.239, 0.213],
    [0.238, 0.245],
    [0.224, 0.268],
    [0.19, 0.286],
    [0.178, 0.299],
    [0.155, 0.314],
    [0, 0.337],
  ])
}
