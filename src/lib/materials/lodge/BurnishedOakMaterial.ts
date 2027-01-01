import type {Node} from 'three/webgpu'

import {color, float, hash, mix, normalWorldGeometry, positionWorld, texture, vec2, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'
import {pieceRandom} from 'wood-materials/laid.ts'
import {drawnSeedTurn, layoutOffset} from 'wood-materials/seeds.ts'

import lodge, {lodgeFloorboards, lodgeFloorOil} from '#src/lib/gallery/lodge.ts'
import interior from '#src/lib/gallery/lodgeInterior/layout.ts'

import {visibleDetail, worldNormalToView} from '../filters.ts'
import {floorPlane, stripe, tileAt} from '../floors/layout.ts'
import {lightIndoors} from '../lights/index.ts'
import pixelField from '../pixelFields/index.ts'
import {turn} from '../sdf.ts'
import {size, stockHeight} from './oak.ts'

type Float = Node<'float'>
type Vec2 = Node<'vec2'>

/** Where a point lies on its board, in the same courses as {@link lodgeFloorboards}, which run on through every opening of the room. */
function board() {
  const {width, length: [shortest, longest], seed} = lodgeFloorboards.layout
  const offset = layoutOffset(seed ?? 0)
  const row = positionWorld.z.div(width)
  const course = row.floor()
  const length = mix(float(shortest), float(longest), hash(course.add(offset)))
  const piece = positionWorld.x.add(hash(course.add(offset + 104_729)).mul(longest)).div(length)
  const roll = pieceRandom(course.toInt().mul(4099).add(piece.floor().toInt()).add(offset * 3))
  const local = vec2(piece.fract().sub(0.5).mul(length), row.fract().sub(0.5).mul(width))
  const cut = roll(5).add(drawnSeedTurn).fract()
  return {
    /** where in its log the board was sawn, 0–1 */
    cut,
    /** how far the point lies inside the board’s ends and edges */
    inset: vec2(length, width).mul(0.5).sub(local.abs()),
    length,
    local,
    /** independent random numbers of the board */
    roll,
    tone: hash(cut.mul(7919).floor().add(13)),
  }
}
/** What walking and the fire have done to the floor: the traffic from the Corridor swings east behind the couch, grit gets trodden in before the fire, where the occasional spark got past the guard, and the armchairs were dragged about. */
function wear(p: Vec2, pixel: Float) {
  const marks = texture(pixelField('oakWear', {
    blank: [128, 128, 128, 0],
    height: size,
    width: size,
  }))
  const cloud = marks.sample(turn(p, 0.41).mul(0.14))
  const scale = marks.sample(turn(p, -0.75).mul(0.49))
  const tooth = marks.sample(p.mul(2.15).add(vec2(cloud.r, scale.r).mul(0.38)))
  const dirt = scale.g.sub(0.5).add(tooth.g.sub(0.5).mul(0.58)).add(cloud.g.sub(0.5).mul(0.66))
  const bend = vec2(p.x, p.y.negate().add(lodge.tunnelZ - lodge.center[1]))
  const track = bend.min(0).length().add(bend.x.min(bend.y).max(0)).add(dirt.mul(0.87))
  const {hearth} = interior.fireplace
  const front = p.y.sub(hearth.z - hearth.size[2] / 2)
  const fireside = vec2(p.x.mul(0.41), front).length().smoothstep(0.39, 1.31).oneMinus()
  const chair = interior.armchairs[0].position
  const drag = vec2(p.x.abs().sub(chair[0]), p.y.sub(chair[2])).length().smoothstep(0.57, 1.33).oneMinus()
  const polish = track.smoothstep(0.41, 2.45).oneMinus().max(fireside).max(drag.mul(0.84)).add(dirt.mul(0.46)).clamp(0, 1)
  const cinder = tileAt(turn(p, -0.37), 0.123)
  const landing = cinder.local.add(vec2(cinder.roll(1), cinder.roll(2)).sub(0.5).mul(0.085))
  const speck = landing.mul(vec2(0.78, 1.1)).length().add(tooth.g.sub(0.5).mul(0.006))
  const radius = cinder.roll(3).pow2().mul(0.006).add(0.0016)
  const spark = speck.div(radius).smoothstep(0.43, 1.76).oneMinus().mul(visibleDetail(pixel, radius.mul(5))).mul(fireside.sub(cinder.roll(4)).smoothstep(0.14, 0.67))
  const scuff = scale.a.mul(cloud.g.add(drag).smoothstep(0.22, 0.94)).add(tooth.a.mul(scale.g.smoothstep(0.38, 0.72)))
  return {
    dirt,
    marks,
    /** how far the oil is polished away, 0–1 */
    polish,
    scratch: scuff.mul(polish.add(0.25)).min(1),
    /** the pits sparks burned */
    spark,
    tooth,
  }
}
/** A short branch shows as an oblique eye with a split from its heart, which pushes the fibers and the years around it aside. */
function branch({cut, length, local, roll}: ReturnType<typeof board>, tooth: Node<'vec4'>, pixel: Float) {
  const x = local.x.sub(roll(2).sub(0.5).mul(length).mul(0.86))
  const y = local.y.sub(cut.sub(0.5).mul(0.19)).add(x.mul(roll(3).sub(0.5)).mul(0.21))
  const radius = roll(4).pow2().mul(0.018).add(0.006)
  const d = vec2(x.mul(roll(7).mul(0.4).add(0.33)), y).length()
  const present = roll(1).step(0.52)
  const swell = d.div(radius.mul(3.2)).pow2().negate().exp().mul(present)
  const core = d.add(tooth.g.sub(0.5).mul(0.004)).add(tooth.b.sub(0.5).mul(0.002))
  const r = core.div(radius)
  const rim = stripe(core.sub(radius), 0.0011, pixel).mul(tooth.g.add(0.17))
  const curls = r.mul(radius.mul(514).add(12)).sin().mul(0.14).mul(visibleDetail(pixel, radius.mul(0.32)))
  const shake = y.add(tooth.g.sub(0.5).mul(0.005)).sub(x.mul(roll(3).sub(0.5)).mul(0.33))
  const split = stripe(shake, 0.00072, pixel).mul(x.abs().div(radius).smoothstep(0, 5).oneMinus()).mul(roll(9).smoothstep(0.06, 0.45))
  const eye = r.smoothstep(0.54, 1.2).oneMinus().mul(curls.add(0.49)).add(r.smoothstep(0, 0.43).oneMinus().mul(0.28)).add(rim.mul(0.42)).add(split.mul(0.41))
  return {
    bow: y.mul(swell),
    knot: eye.min(0.91).mul(present).mul(visibleDetail(pixel, radius.mul(4))),
    swell,
  }
}
/** The figure of the wood. Wide flat cuts run in and out of the years in cathedrals, steeper ones show narrow strands of late wood and more fleck. */
function grain(p: Vec2, plank: ReturnType<typeof board>, {marks, tooth}: ReturnType<typeof wear>, pixel: Float) {
  const stock = texture(pixelField('oakStock', {
    anisotropy: 2,
    blank: [121, 128, 136, 128],
    height: stockHeight,
    width: size,
  }))
  const {local, cut, roll} = plank
  const {bow, knot, swell} = branch(plank, tooth, pixel)
  const shift = vec2(cut, roll(9))
  // Every texture is filtered by the floor’s own slope here, as its coordinates jump into another log at every joint.
  const wander = (rate: Vec2, offset: Vec2) => marks.sample(p.mul(rate).add(offset)).grad(p.dFdx().mul(rate), p.dFdy().mul(rate))
  const slow = wander(vec2(0.12, 0.19), shift)
  const drift = wander(vec2(0.69, 0.85), shift.yx)
  const fiber = local.y.add(slow.r.sub(0.5).mul(0.017)).add(drift.r.sub(0.5).mul(0.0023)).sub(bow)
  const across = fiber.add(roll(11).sub(0.5).mul(0.166))
  const taper = local.x.mul(roll(12).sub(0.5)).mul(0.048)
  const depth = roll(6).mul(0.055).add(0.069).add(taper).add(slow.r.sub(0.5).mul(0.024)).add(drift.r.sub(0.5).mul(0.0025)).sub(swell.mul(0.015))
  const radius = vec2(across, depth).length().max(0.001)
  const sample = (ordinate: Float, rate: Vec2, offset: Vec2) => {
    const slope = (d: Vec2, rise: Float) => {
      const limit = d.length().mul(2)
      return vec2(d.x, rise.clamp(limit.negate(), limit)).mul(rate)
    }
    return stock.sample(vec2(local.x, ordinate).mul(rate).add(offset)).grad(slope(p.dFdx(), ordinate.dFdx()), slope(p.dFdy(), ordinate.dFdy()))
  }
  const rings = sample(radius, vec2(0.35, cut.mul(0.91).add(0.94)), shift)
  const pores = sample(fiber, vec2(1.52, 2.33), shift.yx)
  const quarter = across.div(radius)
  const rays = pores.b.smoothstep(0.68, 0.89).mul(quarter.abs()).mul(drift.g)
  return {
    /** how much lighter or darker the wood is, around zero */
    figure: rings.r.sub(0.475).mul(0.98).add(pores.b.sub(0.53).mul(0.54)).add(rays.mul(0.68)).add(slow.g.sub(0.5).mul(0.25)).add(drift.g.sub(0.5).mul(0.13)),
    knot,
    /** how steeply it rises across the boards */
    relief: rings.g.sub(0.5).mul(quarter).mul(0.54).add(pores.a.sub(0.5).mul(0.34)),
  }
}
/** The joints, shadowed hairlines between worn, rolled edges. Ends and edges are filtered separately before they fold into a board, so even a pixel in the middle of a joint sees its proper width. */
function edges({inset, local, roll}: ReturnType<typeof board>, footprint: Vec2, tooth: Node<'vec4'>) {
  const chip = tooth.r.sub(0.5).mul(0.00165).add(tooth.g.sub(0.5).mul(0.0011)).add(tooth.b.sub(0.5).mul(0.00067))
  const distance = inset.add(chip)
  // Both sides of a gap share one soft filter, so a gap below a pixel shades two neighboring ones instead of blinking between them.
  const half = vec2(0.00128, 0.00168).sub(chip).max(0.0004)
  const near = half.sub(inset).div(footprint).smoothstep(-1, 1)
  const far = half.add(inset).div(footprint).smoothstep(-1, 1).oneMinus()
  const band = near.sub(far)
  const fade = footprint.smoothstep(0.0012, 0.0052).oneMinus()
  const lip = distance.smoothstep(0.001, 0.0086).oneMinus().mul(fade)
  const shadow = distance.smoothstep(0, 0.0059).oneMinus().mul(fade)
  const crack = local.y.add(roll(7).sub(0.5).mul(0.17)).add(chip.mul(1.4)).add(local.x.mul(0.011))
  return {
    /** the short splits that drying left in some of the ends */
    check: stripe(crack, 0.00077, footprint.y).mul(inset.x.smoothstep(0, 0.17).oneMinus()).mul(roll(3).add(local.x.mul(0.19)).smoothstep(0.46, 1)),
    /** how far the board is cupped and lists, as a slope across it */
    cup: roll(10).sub(0.5).mul(local.y).mul(0.93).add(roll(8).sub(0.5).mul(0.026)),
    /** how much lighter the rolled edges are than the shadow next to them */
    exposed: lip.x.max(lip.y).sub(shadow.x.max(shadow.y)),
    joint: band.x.max(band.y),
    stain: distance.x.min(distance.y).smoothstep(0, 0.019).oneMinus().mul(tooth.g.add(0.6)),
    /** the slope of the rolled edges */
    tilt: lip.mul(local.sign()).mul(0.32).mul(inset.smoothstep(0, footprint.mul(1.54))),
  }
}

/**
 * The Lodge’s wide oak boards, oiled, burnished by years of boots and lit only by indoor lights: every one cut from a log of its own, with grain that bends round split knots, rolled edges, scuffs and sparks’ burns before the hearth.
 *
 * It is laid out in world space, so the threshold and the tunnel’s timber continue its boards and joints. All its relief is in the normal, so the rug and the furniture stand flat on it.
 */
export default class BurnishedOakMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({
      name: 'Burnished oak',
      envMapIntensity: lodgeFloorOil.envMapIntensity,
    })
    const {point: p, pixel} = floorPlane(lodge.center)
    const footprint = p.fwidth().max(0.00001)
    const plank = board()
    const age = wear(p, pixel)
    const {dirt, polish, scratch, spark, tooth} = age
    const {figure, knot, relief} = grain(p, plank, age, pixel)
    const {check, cup, exposed, joint, stain, tilt} = edges(plank, footprint, tooth)
    const {dark, light, seam} = lodgeFloorboards.timber.color
    const timber = mix(color(dark), color(light), plank.cut.mul(0.35).add(0.315)).mul(plank.tone.mul(0.44).add(0.79))
    // Warm oil in the hollows, a cooler straw color on the high, trodden grain.
    const patina = dirt.mul(0.17).add(tooth.b.sub(0.5).mul(0.19)).add(0.945)
    const sanded = polish.mul(vec3(0.011, 0.019, 0.014))
    const worn = timber.add(sanded).mul(patina).mul(figure.add(1).max(0.33)).mul(knot.oneMinus())
    const face = worn.mul(stain.mul(-0.183).add(exposed.mul(0.75)).add(1)).add(scratch.mul(vec3(0.122, 0.072, 0.036)))
    const gap = color(seam).mul(tooth.g.mul(2.2).add(0.92))
    // Where a whole board is only a few pixels wide, it turns into their average, from its edges inward, where a pixel is likeliest to straddle two tones of oak.
    const coverage = plank.inset.div(footprint).smoothstep(0, 1.15)
    const visible = visibleDetail(footprint.y, lodgeFloorboards.layout.width)
    const detail = visible.mul(coverage.x.min(coverage.y))
    const average = mix(color(dark), color(light), 0.42).add(sanded).mul(patina)
    this.colorNode = mix(mix(average, face, detail), gap, joint.max(spark).max(check.mul(0.71)).mul(visible))
    const brush = relief.mul(lodgeFloorOil.brushed).mul(visibleDetail(pixel, 0.007)).add(cup).add(dirt.mul(0.032))
    const slope = vec2(tooth.b.sub(0.5).mul(0.049), brush).add(tilt).mul(detail).mul(joint.oneMinus()).mul(normalWorldGeometry.y.step(0.5))
    this.normalNode = worldNormalToView(normalWorldGeometry.add(vec3(slope.x, 0, slope.y)))
    const rough = plank.roll(8).sub(0.5).mul(0.11).sub(figure.mul(0.063)).add(knot.mul(0.11)).add(scratch.add(spark).mul(0.23))
    const oil = float(lodgeFloorOil.roughness.matte).sub(polish.mul(0.159)).add(dirt.mul(0.095))
    this.roughnessNode = oil.add(rough.mul(detail)).add(joint.mul(visible).mul(0.22)).clamp(0.395, 0.95)
  }
}
let shared: BurnishedOakMaterial | undefined

/** The page’s one floor of the Lodge, which its threshold and the Bastion’s timber continue. It lives as long as the page: borrow it, never dispose it. */
export function lodgeFloor() {
  return shared ??= lightIndoors(new BurnishedOakMaterial)
}
