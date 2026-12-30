import type {Node, Texture} from 'three/webgpu'

import {color, float, mix, mx_noise_float, normalWorldGeometry, positionWorld, texture, vec2, vec3} from 'three/tsl'

import forge, {forgeGauge, forgeVestibule} from '#src/lib/gallery/forge.ts'

import {insideBy, visibleDetail, worldNormalToView} from '../../filters.ts'
import {floorPlane, stripe, tileAt} from '../../floors/layout.ts'
import {planarMetalOutputs} from '../../floors/planarMetalOutputs.ts'
import pixelField from '../../pixelFields/index.ts'
import PlanarMirrorMaterial from '../../PlanarMirrorMaterial.ts'
import {repeat, turn} from '../../sdf.ts'
import {size} from './toolMarks.ts'

/** A cut and finish before the brass is let in. Tilt is the horizontal component of a normal with an up component of one. */
export type Paving = (floor: Workshop) => {
  color: Node<'vec3'>
  metalness?: Float
  name: string
  recess: Float
  roughness: Float
  tilt: Vec2
}
type Float = Node<'float'>
type Vec2 = Node<'vec2'>

type Workshop = ReturnType<typeof workshop>

/** One graph and one bank of marks per Forge, even when two separate materials sample the mirror. */
export function createPaving(draw: Paving) {
  const floor = workshop(pixelField('toolMarks', {
    blank: [128, 128, 128, 0],
    height: size,
    width: size,
  }))
  const face = draw(floor)
  const {burns, chips, grit, oil, polish, scratches, toothTilt} = floor
  const {bed, brass, punch, rim} = gauge(floor)
  const top = normalWorldGeometry.y.step(0.5)
  const kerf = bed.sub(brass)
  const recess = face.recess.mul(bed.oneMinus()).add(kerf).add(punch.mul(brass))
  const rough = face.roughness.add(burns.mul(0.12)).sub(oil.mul(0.11))
  const roughness = mix(rough, float(0.39).sub(rim.mul(0.062)).add(chips.mul(0.19)), brass).add(recess.mul(0.23)).clamp(0.25, 0.94)
  const shine = roughness.smoothstep(0.32, 0.79).oneMinus()
  const used = face.color.mul(oil.mul(-0.4).add(1)).mul(burns.mul(-0.61).add(1)).mul(chips.mul(0.31).add(grit.mul(0.26)).add(1))
  const bright = mix(color(0x97_5B_25), color(0xF9_C1_60), polish.mul(0.37).add(chips.mul(0.87)).add(grit.mul(0.38)).add(0.4).clamp(0, 1)).mul(rim.mul(0.48).sub(punch.mul(0.83)).add(1))
  const cut = color(0x34_24_18).mul(chips.mul(0.61).add(1))
  const inlaid = used.mul(bed.oneMinus()).add(cut.mul(kerf)).add(bright.mul(brass))
  const albedo = inlaid.mul(scratches.mul(0.42).add(1))
  const metalness = mix(face.metalness ?? float(0), float(0.62), brass).mul(recess.oneMinus())
  // A cut joint ends under the metal. Tip its normal analytically: screen derivatives would alternate which side of a joint or pit catches the sun with the parity of the pixel.
  const tilt = face.tilt.mul(bed.oneMinus()).add(toothTilt).mul(top)
  const normal = worldNormalToView(normalWorldGeometry.add(vec3(tilt.x, 0, tilt.y)))
  return {
    name: face.name,
    albedo,
    metalness,
    normal,
    roughness,
    mask: shine.mul(0.8).add(0.2).mul(recess.oneMinus()).mul(top),
    loss: shine.mul(-1.9).add(4.1),
  }
}
/** Wear is continuous across the joints, even the one between the two meshes. The path between the benches wears smooth; scale and spilled oil stay toward the sides. */
function workshop(marks: Texture) {
  const {point: p, pixel} = floorPlane(forge.center)
  const vestibule = positionWorld.xz.sub(vec2(...forgeVestibule.center))
  const noise = texture(marks)
  // Use world derivatives for marks cut from a different part of the texture on each board. Differentiating those jumps gives a flickering strip of the coarsest mip beside every seam.
  const sample = (point: Vec2, rate: Vec2 | number, offset: Float | Vec2, axis?: Vec2) => {
    const project = (v: Vec2) => (axis ? vec2(v.dot(axis), v.y.mul(axis.x).sub(v.x.mul(axis.y))) : v).mul(rate)
    return noise.sample(point.mul(rate).add(offset)).grad(project(p.dFdx()), project(p.dFdy()))
  }
  const clouds = mx_noise_float(p.mul(0.76))
  const stain = noise.sample(turn(p, 0.41).mul(0.168).add(clouds.mul(0.064)))
  const scale = noise.sample(p.mul(0.87).add(vec2(stain.r, clouds).mul(0.137)))
  const tooth = noise.sample(turn(p, -0.83).mul(3.83).add(vec2(clouds, stain.r).mul(0.51)))
  const fine = noise.sample(turn(p, 0.72).mul(11.9)).b.sub(0.5)
  const grit = tooth.b.sub(0.5).mul(0.76).add(fine.mul(0.88))
  const chips = scale.g.add(tooth.g.mul(0.48)).sub(0.74)
  const tracked = p.x.abs().add(clouds.mul(0.74)).add(scale.r.mul(0.57)).smoothstep(0.74, 3.2).oneMinus()
  const polish = tracked.mul(0.53).add(stain.r.mul(0.37)).add(scale.r.mul(0.32)).clamp(0, 1)
  const pool = stain.g.add(clouds.mul(0.31)).add(chips.mul(0.34)).sub(tracked.mul(0.065))
  const oil = pool.smoothstep(0.57, 0.89).mul(0.68).add(pool.smoothstep(0.78, 0.85).mul(0.32))
  // Small pits cluster where spatters of hot metal landed. Some deep, bright scrapes come in pairs, from dragging heavy tools.
  const splatter = scale.r.mul(0.35).add(stain.g).smoothstep(0.62, 0.91)
  const burns = chips.smoothstep(0.23, 0.44).max(tooth.g.smoothstep(0.68, 0.87)).mul(splatter)
  const drag = tileAt(turn(p, 0.32), 0.48)
  const angle = drag.roll(1).mul(Math.PI)
  const axis = vec2(angle.cos(), angle.sin())
  const center = drag.local.add(vec2(drag.roll(2), drag.roll(3)).sub(0.5).mul(0.18))
  const along = center.dot(axis).abs()
  const lateral = center.x.mul(axis.y).sub(center.y.mul(axis.x))
  const span = drag.roll(4).mul(0.12).add(0.02)
  const pressure = along.div(span).smoothstep(0.2, 1).oneMinus().mul(drag.roll(5)).mul(chips.add(0.86))
  const stroke = lateral.abs().min(lateral.sub(0.006).abs().add(0.0007))
  const cut = stripe(stroke, 0.00145, pixel).mul(pressure).mul(visibleDetail(pixel, 0.018))
  const scratches = tooth.a.add(scale.a.mul(stain.r.smoothstep(0.4, 0.72))).add(cut).min(1)
  const toothTilt = vec2(tooth.b.sub(0.5), fine).mul(burns.mul(0.15).add(scratches.mul(0.18)).add(0.076))
  return {
    burns,
    chips,
    grit,
    oil,
    p,
    pixel,
    polish,
    sample,
    scratches,
    toothTilt,
    vestibule,
  }
}
/** The ruler’s main strips and double ring sit in a dark bed. File-bright edges, tarnish, punch marks at the meters. Filter the ticks along the rule, not across it. */
function gauge({p, pixel, vestibule}: Workshop) {
  const rule = p.x.abs().sub(forgeGauge.offset)
  const end = p.y.abs().sub(forge.size[1] / 2 - forgeGauge.inset)
  const footprint = p.fwidth()
  const inHall = insideBy(end, footprint.y)
  const ring = vestibule.length()
  const radial = ring.fwidth()
  const strip = (extra: number) => stripe(rule, forgeGauge.strip / 2 + extra, footprint.x).mul(inHall)
    .max(stripe(ring.sub(1.78), 0.018 + extra, radial))
    .max(stripe(ring.sub(1.89), 0.008 + extra, radial))
  const rails = strip(0)
  const rim = rails.sub(strip(-0.0025))
  const ticks = (extra: number) => forgeGauge.ticks.reduce<Float>((result, [step, length]) => {
    const line = stripe(repeat(p.y, step), 0.004 + step * 0.004 + extra, footprint.y)
    const span = insideBy(rule.sub(length / 2).abs().sub(length / 2 + extra), footprint.x)
    return result.max(line.mul(span).mul(visibleDetail(footprint.y, step)))
  }, float(0)).mul(inHall)
  const pin = vec2(rule, repeat(p.y, 1)).length()
  const punch = stripe(pin.sub(0.008), 0.0015, pixel).max(insideBy(pin.sub(0.003), pixel)).mul(inHall).mul(visibleDetail(pixel, 0.04))
  const brass = rails.max(ticks(0))
  const bed = strip(0.0045).max(ticks(0.002))
  return {
    bed,
    brass,
    punch,
    rim,
  }
}

/** No displacement: even the inlay’s lip is only a shading normal. */
export default class PavingMaterial extends PlanarMirrorMaterial {
  constructor(graph: ReturnType<typeof createPaving>, reflections: boolean) {
    super(null, {
      color: 0xFF_FF_FF,
      envMapIntensity: 0.65,
      roughness: 0.55,
      reflection: reflections ? {
        strength: 0.055,
        grazingStrength: 0.28,
        loss: graph.loss,
        mask: graph.mask,
      } : undefined,
    })
    this.name = graph.name
    this.colorNode = graph.albedo
    this.roughnessNode = graph.roughness
    this.metalnessNode = graph.metalness
    this.normalNode = graph.normal
    this.mrtNode = planarMetalOutputs()
  }
}
