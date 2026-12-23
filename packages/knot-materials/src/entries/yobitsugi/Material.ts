import type {Node, Texture} from 'three/webgpu'

import hsl from 'okhsl'
import {asin, atan, color, float, Fn, If, mix, mx_fractal_noise_float, mx_noise_float, mx_noise_vec3, mx_worley_noise_vec3, negateOnBackSide, positionGeometry, struct, time, transformNormalToView, vec2, vec3} from 'three/tsl'

import {tubeFrame} from '../../candidates/claude_opus/lib/tubeFrame.ts'
import {knotTubeRadius} from '../../candidates/claude_opus/lib/tubeMetric.ts'
import {voronoi} from '../../candidates/claude_opus/lib/voronoi3dStruct.ts'
import {inkFill, inkLine} from '../../lib/atelier.ts'
import {cellNoiseVec3} from '../../lib/cellNoiseVec3.ts'
import {glints} from '../../lib/glints.ts'
import KnotMaterial from '../../lib/KnotMaterial.ts'
import {spectralColor} from '../../lib/spectralColor.ts'
import {TAU} from '../../lib/TAU.ts'
import {viewerFrame} from '../../lib/viewerFrame.ts'
import knotData from './data.ts'

/** What a shard is painted with. `q` is measured on the shard itself, `deep` lies below its glaze. */
type Shard = {
  deep: Node<'vec3'>
  facing: Node<'float'>
  footprint: Node<'float'>
  q: Node<'vec2'>
  random: Node<'vec3'>
}
type Glaze = {
  color: Node<'vec3'>
  metalness: Node<'float'>
  roughness: Node<'float'>
}
const porcelain = color(hsl.integer(95, 22, 94))
const cobaltWash = (amount: Node<'float'>) => mix(color(hsl.integer(262, 82, 52)), color(hsl.integer(266, 96, 22)), amount)
/** Longquan celadon: jade glaze pooling over a net of iron-stained crackle */
function celadon({deep, footprint}: Shard): Glaze {
  const coarse = mx_worley_noise_vec3(deep.mul(26), 1, 0)
  const fine = mx_worley_noise_vec3(deep.mul(61).add(4.1), 1, 0)
  const crack = (cells: Node<'vec3'>, scale: number, width: number) => cells.y.sub(cells.x).smoothstep(width, footprint.mul(scale * 2).add(width)).oneMinus()
  const pooling = mx_noise_float(deep.mul(9)).mul(0.5).add(0.5)
  const jade = mix(color(hsl.integer(165, 42, 58)), color(hsl.integer(150, 38, 80)), pooling)
  return {
    color: mix(mix(jade, color(hsl.integer(62, 55, 34)), crack(fine, 61, 0.012).mul(0.4)), color(hsl.integer(45, 60, 20)), crack(coarse, 26, 0.022).mul(0.8)),
    metalness: float(0),
    roughness: float(0.16),
  }
}
/** Seigaiha: the calm blue waves, in overlapping rows of concentric arcs */
function waves({footprint, q, random}: Shard): Glaze {
  const size = 0.052
  const grid = q.div(size)
  let radius: Node<'float'> = float(0.5)
  let shade: Node<'float'> = float(0)
  // Rows closer to the viewer cover those behind them.
  for (const back of [2, 1, 0]) {
    const row = grid.y.mul(4).floor().sub(back)
    const x = grid.x.add(row.mod(2).mul(0.5)).fract().sub(0.5)
    const y = grid.y.sub(row.mul(0.25))
    const distance = vec2(x, y).length()
    const covers = distance.step(0.5).oneMinus()
    radius = mix(radius, distance, covers)
    shade = mix(shade, cellNoiseVec3(vec3(row.add(0.5), grid.x.add(row.mod(2).mul(0.5)).floor().add(0.5), random.x.mul(50))).x, covers)
  }
  const pixel = footprint.div(size)
  const lines = [0.485, 0.375, 0.265, 0.155].reduce<Node<'float'>>((sum, ring) => sum.max(inkLine(radius.sub(ring), 0.017, pixel)), float(0))
  const wash = radius.mul(1.5).mul(shade.mul(0.5).add(0.25))
  return {
    color: mix(mix(porcelain, color(hsl.integer(258, 70, 72)), wash.clamp()), cobaltWash(shade), lines),
    metalness: float(0),
    roughness: float(0.1),
  }
}
/** Plum blossoms: brushed petals on bare porcelain, scattered along ink branches */
function blossoms({footprint, q, random}: Shard): Glaze {
  const size = 0.066
  const seeded = q.add(random.xy.mul(3))
  const grid = seeded.div(size)
  const identity = cellNoiseVec3(vec3(grid.floor().add(0.5), random.z.mul(40)))
  const local = grid.fract().sub(0.5).sub(identity.xy.sub(0.5).mul(0.24))
  const radius = local.length()
  const angle = atan(local.y, local.x.add(0.000001)).add(identity.z.mul(TAU))
  const lobes = angle.mul(2.5).cos().abs().pow(0.45).mul(0.11).add(0.19)
  const pixel = footprint.div(size)
  const flower = radius.sub(lobes)
  const present = identity.z.step(0.3)
  const petal = inkFill(flower, pixel).mul(present)
  const outline = inkLine(flower, 0.011, pixel).mul(present)
  const stamens = inkLine(angle.mul(7).sin().mul(radius).mul(0.14), 0.004, pixel).mul(radius.smoothstep(0.03, 0.045)).mul(radius.smoothstep(0.11, 0.13).oneMinus()).mul(present)
  const eye = inkFill(radius.sub(0.032), pixel).mul(present)
  const branchField = mx_noise_float(vec3(seeded.mul(8.5), random.x.mul(17))).div(8.5)
  const branch = inkLine(branchField, 0.0022, footprint).mul(petal.oneMinus())
  const wash = mix(porcelain, color(hsl.integer(260, 72, 70)), mx_noise_float(vec3(seeded.mul(14), 7)).smoothstep(0.1, 0.6).mul(0.4))
  const painted = mix(mix(wash, cobaltWash(float(0.85)), branch), mix(color(hsl.integer(255, 60, 90)), color(hsl.integer(260, 85, 62)), radius.div(0.3).oneMinus().clamp()), petal)
  return {
    color: mix(painted, cobaltWash(float(0.7)), outline.max(stamens).max(eye)),
    metalness: float(0),
    roughness: float(0.1),
  }
}
/** Shippo: seven treasures, circles that share every petal, in iron red with a breath of gold */
function treasures({footprint, q}: Shard): Glaze {
  const size = 0.034
  const grid = q.div(size)
  const pixel = footprint.div(size)
  const ring = (offset: number) => grid.add(offset).fract().sub(0.5).length()
  const a = ring(0)
  const b = ring(0.5)
  const lines = inkLine(a.sub(0.5), 0.02, pixel).max(inkLine(b.sub(0.5), 0.02, pixel))
  const diamond = a.max(b).smoothstep(0.5, 0.52).oneMinus()
  const dot = inkFill(a.min(b).sub(0.07), pixel)
  const red = color(hsl.integer(30, 92, 40))
  return {
    color: mix(mix(mix(red, porcelain, diamond.mul(0.93)), red, lines), color(hsl.integer(80, 96, 74)), dot),
    metalness: dot.mul(0.9),
    roughness: mix(float(0.12), float(0.25), dot),
  }
}
/** Sang de bœuf: copper red that ran in the kiln and paled where it thinned */
function oxblood({deep}: Shard): Glaze {
  const flow = mx_fractal_noise_float(deep.mul(vec3(30, 6, 30)), 3, 2, 0.5)
  const depth = flow.mul(0.6).add(0.5).clamp()
  return {
    color: mix(mix(color(hsl.integer(20, 96, 13)), color(hsl.integer(24, 96, 40)), depth), color(hsl.integer(300, 45, 52)), flow.smoothstep(0.35, 0.75).mul(0.6)),
    metalness: float(0),
    roughness: float(0.06),
  }
}
/** Yohen tenmoku: black glaze holding star-like spots whose halos turn with the viewer */
function tenmoku({deep, facing}: Shard): Glaze {
  const cells = mx_worley_noise_vec3(deep.mul(24), 1, 0)
  const fur = mx_noise_float(deep.mul(70)).mul(0.08)
  const spot = cells.x.add(fur).smoothstep(0.2, 0.3).oneMinus()
  const halo = cells.x.add(fur).sub(0.33).div(0.13).pow2().negate().exp()
  const shift = spectralColor(facing.mul(7).add(cells.x.mul(11)))
  return {
    color: mix(mix(color(hsl.integer(265, 60, 4)), shift.add(0.35).mul(color(hsl.integer(258, 95, 42))), halo), color(hsl.integer(240, 20, 70)), spot.mul(0.75)),
    metalness: spot.max(halo).mul(0.75),
    roughness: mix(float(0.08), float(0.24), spot),
  }
}
const Finish = struct({
  color: 'vec3',
  metalness: 'float',
  roughness: 'float',
}, 'GlazeFinish')
type Member = <Type extends 'float' | 'vec3'>(name: string) => Node<Type>
const collection = [celadon, waves, tenmoku, blossoms, oxblood, treasures]
/** Branches instead of blending, so a pixel only pays for the glaze it shows. No glaze may use derivatives: they are undefined in non-uniform control flow. */
const fire = Fn(([deep, facing, footprint, q, random]: [Node<'vec3'>, Node<'float'>, Node<'float'>, Node<'vec2'>, Node<'vec3'>]) => {
  const rgb = vec3(0).toVar()
  const metalness = float(0).toVar()
  const roughness = float(0.1).toVar()
  const pick = random.z.mul(collection.length - 0.001).floor().toVar()
  for (const [index, glaze] of collection.entries()) {
    If(pick.equal(index), () => {
      const finish = glaze({
        deep,
        facing,
        footprint,
        q,
        random,
      })
      rgb.assign(finish.color)
      metalness.assign(finish.metalness)
      roughness.assign(finish.roughness)
    })
  }
  return Finish(rgb, metalness, roughness)
})
function glazeShard({deep, facing, footprint, q, random}: Shard): Glaze {
  const result = (fire(deep, facing, footprint, q, random) as unknown as {toVar: () => {get: Member}}).toVar()
  return {
    color: result.get<'vec3'>('color'),
    metalness: result.get<'float'>('metalness'),
    roughness: result.get<'float'>('roughness'),
  }
}
const shardScale = 5.2
/** Yobitsugi, “calling in to mend”: a vessel restored with shards of other vessels. Every shard keeps the glaze, the painting and the warp of the pot it came from, and all are held by raised seams of gold lacquer. */
export default class extends KnotMaterial {
  constructor(environment: Texture) {
    super(environment, 1.05)
    this.name = knotData.id
    const p = positionGeometry
    const {along, around, facing, normal, metric, view} = tubeFrame()
    const {near, intimate} = viewerFrame()
    const footprint = metric.fwidth().length().mul(0.6).max(0.00002).toVar()
    // Breaks run straight, then wander a little like real fractures.
    const warp = mx_noise_vec3(p.mul(9)).mul(0.011).add(mx_noise_vec3(p.mul(34)).mul(0.0022))
    const shard = voronoi(p.add(warp).mul(shardScale).add(2.7), 0.92)
    const random = shard.random.toVar()
    const edge = shard.border.div(shardScale).toVar()
    const outward = shard.borderDirection.toVar()
    // Position on the shard, unrolled from the curved surface. It never meets the UV seams.
    const offset = shard.toFeature.negate().div(shardScale)
    const flat = vec2(offset.dot(along), asin(offset.dot(around).div(knotTubeRadius).clamp(-0.99, 0.99)).mul(knotTubeRadius))
    const turn = random.x.mul(Math.PI * 2)
    const q = vec2(flat.x.mul(turn.cos()).sub(flat.y.mul(turn.sin())), flat.x.mul(turn.sin()).add(flat.y.mul(turn.cos()))).toVar()
    const deep = p.sub(view.mul(0.006)).add(random.mul(7)).toVar()
    const {color: glazeColor, metalness: glazeMetal, roughness: glazeRoughness} = glazeShard({
      deep,
      facing,
      footprint,
      q,
      random,
    })
    // Gold lacquer: a rounded bead whose width swells where the urushi pooled
    const pooled = mx_noise_float(p.mul(15)).mul(0.5).add(0.5)
    const seam = pooled.mul(0.0055).add(0.0042).toVar()
    const gold = edge.smoothstep(seam.sub(footprint), seam.add(footprint)).oneMinus().toVar()
    const across = edge.div(seam).clamp()
    const beadSlope = across.mul(across).oneMinus().max(0.06).sqrt().reciprocal().mul(across).mul(0.8)
    // Hairlines and flecks where a crack stopped before it broke the shard
    const strayField = mx_noise_float(p.mul(7.5).add(random.mul(9)))
    const stray = strayField.abs().smoothstep(0.004, strayField.fwidth().add(0.006)).oneMinus().mul(edge.smoothstep(0.004, 0.055).oneMinus()).mul(random.y.step(0.45)).toVar()
    const metal = gold.max(stray).toVar()
    const brushed = mx_noise_vec3(p.mul(120)).mul(0.055).add(mx_noise_vec3(p.mul(28)).mul(0.05))
    // Every shard sits at its own slight tilt, and its broken rim rounds off toward the seam.
    const tilt = random.sub(0.5).mul(0.13)
    const lip = edge.sub(seam).max(0).div(0.006).pow2().negate().exp().mul(0.42)
    const lean = mix(tilt.add(outward.mul(lip)), outward.mul(beadSlope).negate().add(brushed), gold)
    const sculpted = normal.add(lean.sub(normal.mul(lean.dot(normal)))).normalize()
    const viewNormal = negateOnBackSide(transformNormalToView(sculpted)).toVar()
    this.normalNode = viewNormal
    this.clearcoatNormalNode = viewNormal
    const goldColor = mix(color(hsl.integer(76, 96, 72)), color(hsl.integer(88, 92, 86)), pooled)
    const contact = edge.sub(seam).max(0).div(0.009).negate().exp().mul(0.55).mul(metal.oneMinus())
    this.colorNode = mix(glazeColor.mul(contact.oneMinus()), goldColor, metal)
    this.metalnessNode = mix(glazeMetal, float(1), metal)
    this.roughnessNode = mix(glazeRoughness, float(0.2), metal)
    this.clearcoatNode = metal.oneMinus().mul(0.75)
    this.clearcoatRoughness = 0.03
    this.aoNode = contact.oneMinus()
    // The seams remember the fire: a slow glow travels along them and quickens as you come close.
    const current = p.dot(vec3(5.3, -3.7, 4.4)).add(mx_noise_float(p.mul(3)).mul(2.2)).sub(time.mul(0.9)).sin().mul(0.5).add(0.5).pow(5)
    const ember = current.mul(near.mul(0.75).add(0.2)).add(intimate.mul(0.16)).mul(metal)
    const spill = edge.div(0.02).negate().exp().mul(metal.oneMinus()).mul(current).mul(near)
    this.emissiveNode = color(hsl.integer(58, 100, 64)).mul(ember).mul(0.95)
      .add(glazeColor.mul(color(hsl.integer(60, 100, 70))).mul(spill).mul(0.55))
      .add(goldColor.mul(glints(viewNormal, 90)).mul(metal).mul(0.35))
  }
}
