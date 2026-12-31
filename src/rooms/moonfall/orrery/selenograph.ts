import type {WallDesign} from './fittingGeometry.ts'
import type {Float, Point} from './WallFinish.ts'

import {atan, color, float, mix, mx_cell_noise_vec3, roughness, select, vec2} from 'three/tsl'

import {wallFace} from '#src/lib/gallery/architectureDimensions.ts'
import lowerGallery from '#src/lib/gallery/lowerGallery.ts'
import {wallLedHousing} from '#src/lib/gallery/moonfall/fixtures.ts'
import {moonfallTheme as theme} from '#src/lib/gallery/moonfall/palette.ts'
import RevolvedProfileGeometry from '#src/lib/gallery/RevolvedProfileGeometry.ts'
import staircase, {stairFlights, stairTurn} from '#src/lib/gallery/staircase.ts'
import {insideBy, visibleDetail} from '#src/lib/materials/filters.ts'
import {metalFinishes} from '#src/lib/materials/metals.ts'
import {repeat, turn} from '#src/lib/materials/sdf.ts'
import {bandBy} from '#src/lib/materials/walls/localWallPlane.ts'
import MaterialOutputsNode from '#src/lib/rendering/MaterialOutputsNode.ts'

import {plate, plateDepth, rod, sleeve} from './fittingGeometry.ts'
import WallFinish from './WallFinish.ts'

/** Pinpricks of shell, a few of them cut with four long points. One jittered center per square, far enough from its edges even for the longest ray. */
function stars(p: Point, pixel: Float) {
  const grid = p.div(0.35)
  const random = mx_cell_noise_vec3(grid.floor()).toVar()
  const q = grid.fract().sub(0.5).sub(random.xy.sub(0.5).mul(0.61)).abs().mul(0.35)
  const magnitude = random.z.pow(5)
  const radius = magnitude.mul(0.013).add(0.0025)
  const reach = q.x.max(q.y)
  const star = reach.mul(0.22).add(q.x.min(q.y)).sub(0.013)
  const points = insideBy(star, pixel).mul(random.z.smoothstep(0.91, 1))
  const core = insideBy(q.length().sub(radius), pixel)
  const coverage = radius.mul(2).div(pixel).min(1)
  return core.max(points).mul(coverage).mul(magnitude.mul(0.64).add(0.36)).mul(visibleDetail(pixel, 0.155))
}
/** The orbit is graduated along the inside edge. Taking the footprint before wrapping the angle keeps the little hatch marks quiet at a distance. */
function scale(d: Float, angle: Float, pixel: Float) {
  const short = bandBy(repeat(angle, Math.PI / 180).mul(5.8), 0.0035, pixel)
  const long = bandBy(repeat(angle, Math.PI / 36).mul(5.8), 0.0065, pixel)
  return short.mul(visibleDetail(pixel, 0.126)).mul(bandBy(d.add(0.062), 0.025, pixel)).max(long.mul(bandBy(d.add(0.084), 0.047, pixel)))
}
/** A quadratic fillet a meter either side of the change in grade. This keeps the tangent of an inlay continuous between flight and turn. */
const fillet = (x: Float) => x.sub(1).max(0).add(x.add(1).clamp(0, 2).pow2().mul(0.25))
function stairLevel(along: Float, halfTurn: Float) {
  const upper = fillet(along.negate().sub(halfTurn)).mul(-stairFlights[0].slope)
  const lower = fillet(along.sub(halfTurn)).mul(stairFlights[1].slope)
  return upper.sub(lower).add(staircase.turnY - staircase.bottomY)
}
/** A few large basins, with pale ejecta rims and a crescent of shade. Cut into the metal of the moons rather than on the wall behind them. */
function basins(p: Point, pixel: Float) {
  const grid = p.mul(5.2)
  const roll = mx_cell_noise_vec3(grid.floor()).toVar()
  const at = grid.fract().sub(0.5).sub(roll.xy.sub(0.5).mul(0.395))
  const radius = roll.z.pow(3).mul(0.19).add(0.045)
  const d = at.length().div(radius)
  const wall = d.sub(0.94).abs().smoothstep(0.04, 0.29).oneMinus()
  const basin = d.smoothstep(0.47, 0.86).oneMinus()
  const edge = at.x.add(at.y).div(radius).clamp(-1, 1)
  return wall.sub(basin).mul(edge.mul(0.29).add(0.19)).mul(visibleDetail(pixel, radius.div(5.2)))
}
const plateWidth = 0.195
/** how far from their middle Moonfall’s walls meet in the corners */
const corner = lowerGallery.moonfall.size[0] / 2 - wallFace
/** The last moon just clears the casing on the long side of the lower flight. */
const spacing = 5.85
/** A brass orrery let into a dark mineral ground. A different phase over either entrance, moons at the nodes and fine inlaid stars in the dust between. */
class Orrery extends WallFinish {
  constructor() {
    super('Moonfall • selenograph', plateWidth)
    const {x, y} = this.p
    const dust = this.sample(this.field.mul(2.83))
    const cloud = this.sample(turn(this.field, 0.33).mul(vec2(0.073, 0.13)))
    const gas = this.sample(turn(this.field, -0.5).mul(vec2(0.18, 0.31)).add(cloud.a.mul(0.21)))
    const mist = cloud.a.mul(0.61).add(gas.a.mul(0.39)).smoothstep(0.36, 0.81)
    const wash = mix(color(theme.framePile), color(theme.wall).mul(1.33), mist).mul(dust.b.mul(0.63).add(0.78))
    const pinpoints = stars(this.field, this.pixel)
    // The painted orbit climbs with the stairway. The reference level through the curved section is the landing’s, so neither join breaks the bands.
    const halfTurn = select(this.outside, float(stairTurn.outerRadius - wallFace), float(stairTurn.innerRadius + wallFace)).mul(Math.PI / 2)
    const along = select(this.outside, x, x.negate())
    const stairPath = x.mul(Math.PI / spacing).cos().mul(0.34)
    const rise = y.sub(stairLevel(along, halfTurn))
    const across = x.abs()
    const offset = vec2(x, y.add(0.65))
    const mainArc = offset.length().sub(5.8)
    const overhead = y.sub(across.mul(Math.PI / spacing).cos().mul(0.13)).sub(5.58)
    const low = y.sub(across.mul(Math.PI / spacing).cos().mul(-0.25)).sub(0.96)
    const swing = rise.sub(stairPath).sub(1.91)
    const track = select(this.doorway, mainArc, select(this.stairs, swing, overhead)).toVar()
    const wingArc = vec2(across.sub(9.5), y.sub(10.1)).length().sub(8.9)
    const wing = mix(wingArc.negate(), low, across.smoothstep(9.5, 13.8))
    const under = select(this.doorway, wing, select(this.stairs, rise.sub(1.88).add(stairPath), low)).toVar()
    const pixel = this.pixel
    const line = (d: Float, half: number) => bandBy(d, half, pixel)
    const angle = select(this.doorway, atan(offset.x, offset.y), x.div(5.8))
    const marks = scale(track, angle, pixel)
    const frieze = select(this.stairs.or(this.doorway), float(1), across.smoothstep(12.4, 13.52).oneMinus())
    const brass = line(track, 0.014).max(line(track.add(0.163), 0.0045)).max(marks).mul(frieze).max(line(under.sub(0.086), 0.004))
    const trail = line(under, 0.009).max(line(track.sub(0.056), 0.004).mul(frieze))
    // Between the rings the inlays are quieter; on the picture walls they stay high and low, clear of the hang.
    const interval = across.div(spacing).round()
    const wingMoon = across.greaterThan(2.55)
    const axis = select(this.doorway, select(wingMoon, float(4.8), float(0)), interval.mul(spacing))
    const stairHeight = stairLevel(interval.mul(spacing).mul(along.sign()), halfTurn).add(interval.mul(Math.PI).cos().mul(0.34)).add(1.91)
    const height = select(this.doorway, select(wingMoon, float(2.605), float(5.15)), select(this.stairs, stairHeight, interval.mul(Math.PI).cos().mul(0.13).add(5.58)))
    const center = vec2(x.sub(x.sign().mul(axis)), y.sub(height))
    const radius = select(this.doorway, select(wingMoon, float(0.405), float(0.658)), select(interval.equal(0), float(0.266), float(0.147)))
    const r = center.length()
    const distance = r.sub(radius)
    const disk = insideBy(distance, pixel)
    const rim = line(distance.add(0.004), 0.008).max(line(distance.sub(0.082), 0.006))
    const bezel = line(distance.sub(0.045), 0.0025)
    const ticks = bandBy(repeat(atan(center.y, center.x), Math.PI / 6).mul(radius), 0.006, pixel).mul(line(distance.sub(0.046), 0.049))
    const outside = insideBy(float(0.082).sub(distance), pixel)
    const edge = select(this.stairs, float(1), y.smoothstep(0.32, 0.54).mul(y.smoothstep(6.11, 6.32).oneMinus()))
    const clear = outside.mul(select(this.stairs, float(1), y.smoothstep(6.32, 6.58).oneMinus()))
    const space = track.add(0.06).abs().sub(0.125).min(under.sub(0.043).abs().sub(0.052))
    const sky = pinpoints.mul(edge).mul(this.contact.smoothstep(0.1, 0.22)).mul(0.72).mul(distance.smoothstep(0.14, 0.28)).mul(space.smoothstep(0.02, 0.13)).mul(select(this.stairs, float(1), across.sub(corner).negate().smoothstep(0.08, 0.2)))
    const filigree = brass.mul(clear).max(rim).max(ticks).toVar()
    const jewel = trail.mul(clear).max(bezel).max(sky).toVar()
    // An etched globe inside each bezel. A tilted terminator leaves a sliver of light on one limb or sweeps right across the disk.
    const globe = turn(center.div(radius), 0.44)
    const depth = globe.dot(globe).oneMinus().max(0).sqrt()
    const phase = select(this.doorway, select(wingMoon, x.sign().mul(0.46), select(this.seed.equal(0), float(-0.78), float(0.88))), axis.add(this.seed).cos().mul(0.82))
    const terminator = globe.x.mul(phase.pow2().oneMinus().sqrt()).add(depth.mul(phase))
    const lit = insideBy(terminator.negate(), pixel.div(radius).max(0.053))
    const mare = this.sample(this.field.mul(0.72).add(gas.a.mul(0.075)))
    const terra = mare.a.smoothstep(0.24, 0.75).mul(0.58).add(dust.b.mul(0.28)).add(mare.b.mul(0.26)).add(0.09)
    const map = terra.add(basins(this.field, pixel)).clamp(0.1, 1)
    const moon = disk.mul(lit.mul(0.88).add(0.12)).mul(map).toVar()
    const gold = color(metalFinishes.inlayBrass.color).mul(0.6)
    const pearl = color(theme.frameTail)
    const gap = line(distance.sub(0.026), 0.044).max(line(track, 0.031).mul(clear))
    const ground = mix(wash, color(theme.ledHousing), disk.max(gap))
    const show = select(this.doorway, float(1), float(0.42))
    const metal = filigree.mul(show).mul(mare.b.mul(0.39).add(0.75))
    const shell = moon.max(jewel).mul(show)
    const pigment = mix(mix(ground, pearl.mul(0.53), shell), gold, metal)
    const halo = distance.abs().mul(-8).exp().mul(0.021)
    const glow = pearl.mul(shell.mul(0.29).add(halo)).add(gold.mul(metal).mul(0.19))
    // No mirror pass on the dull leaf under the mineral varnish.
    this.mrtNode = new MaterialOutputsNode({metalrough: vec2(0, roughness)})
    this.metalnessNode = metal.mul(0.85)
    this.roughnessNode = dust.b.mul(0.16).add(0.72).sub(metal.max(shell).mul(0.35))
    const rimSlope = line(distance, 0.012).mul(distance.sign()).mul(visibleDetail(pixel, 0.052)).mul(-0.41)
    const dome = center.div(radius).mul(disk.mul(-0.13).add(rimSlope))
    const slopes = dust.rg.sub(0.5).mul(0.25).add(gas.rg.sub(0.5).mul(0.12)).add(dome)
    this.finish(pigment, slopes, glow)
  }
}
/** Split strips meet a round boss with an opal cabochon. */
const selenograph: WallDesign = {
  Face: Orrery,
  accent: metalFinishes.inlayBrass,
  sconce({body, rim, glass}) {
    const {height} = wallLedHousing
    const z = 0.107
    body.push(plate(plateWidth, height, 0, plateDepth, 0.067, 0.006))
    for (const sign of [-1, 1]) {
      rim.push(sleeve(0.049, 0.07, sign * 1.26, z), sleeve(0.046, 0.041, sign * 0.1445, z))
      glass.push(rod(0.033, 1.069, 0, sign * 0.6925, z))
    }
    const boss = new RevolvedProfileGeometry([[0, 0.139], [0.122, 0.139], [0.124, 0.135], [0.124, 0]], {sides: 32})
    const collar = new RevolvedProfileGeometry([[0.091, 0.139], [0.096, 0.151], [0.11, 0.151], [0.115, 0.139]], {sides: 32})
    const opal = new RevolvedProfileGeometry([[0, 0.173], [0.039, 0.167], [0.065, 0.151], [0.073, 0.138]], {sides: 24})
    body.push(boss.rotateX(Math.PI / 2))
    rim.push(collar.rotateX(Math.PI / 2))
    glass.push(opal.rotateX(Math.PI / 2))
  },
}
export default selenograph
