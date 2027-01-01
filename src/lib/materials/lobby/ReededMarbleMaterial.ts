import type {StonePart} from './ashlar.ts'
import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {color, float, hash, mix, normalGeometry, positionWorld, select, vec2, vec3} from 'three/tsl'

import {corniceBands, defaultBaseboardHeight} from '#src/lib/gallery/architectureDimensions.ts'
import lobbyVault from '#src/lib/gallery/lobbyVault.ts'

import bead from '../bead.ts'
import {insideBy, visibleDetail} from '../filters.ts'
import {bandBy} from '../walls/localWallPlane.ts'
import {wallPlane} from '../walls/wallPlane.ts'
import alongWall from './alongWall.ts'
import LobbyWallMaterial from './base/LobbyWallMaterial.ts'
import cipollino from './cipollino.ts'
import grain from './grain.ts'
import openingDistance from './openings.ts'
import {behindCornice, corniceFoot, corniceTop, lintel, sill} from './order.ts'
import {doorAxis, panelEdges, pilaster, pilasters, rondels} from './rhythm.ts'

type Float = Node<'float'>
type Point = Node<'vec2'>

const {halfSpan, rose} = lobbyVault
/** how wide a reed of a pilaster, which has five, and one of the dado is */
const [reed, dadoReed] = [pilaster / 2.5, 0.1]
/** the middle of the field, where the four leaves of a panel meet and the pictures hang */
const middle = (sill + lintel) / 2
/** the size of a slab on the north lunette */
const [slabWidth, slabHeight] = [2, 1.9]
/** Rounded rods side by side with round ends, `from` one height `to` another, as a pixel sees them: how they tilt the wall and how much light gets down between them. */
function reeds(at: Point, span: Point, size: number, from: number, to: number) {
  const half = size / 2
  const x = at.x.div(size).add(0.5).fract().sub(0.5).mul(size)
  const y = at.y.sub((from + to) / 2)
  const end = y.abs().sub((to - from) / 2 - half).max(0).mul(y.sign())
  const away = vec2(x, end).div(half).toVar()
  const reach = away.length().toVar()
  const pixel = span.x.max(span.y)
  const inside = insideBy(reach.sub(0.95).mul(half), pixel)
  // Half gone once a reed is only two pixels wide, as anything thinner can only turn into a moiré.
  const shown = visibleDetail(pixel, size * 1.2)
  const square = reach.mul(reach).min(1).toVar()
  const isOver = y.abs().sub((to - from) / 2 + 0.004).smoothstep(0, 0.006).oneMinus()
  return {
    /** how the rods fall away from their crowns */
    fall: away.mul(vec2(0.62, 0.2)).div(float(1.35).sub(square).sqrt()).mul(inside).mul(shown),
    shade: mix(float(1), mix(float(0.9), square.mul(square).mul(-0.62).add(1.14), shown), isOver),
    /** how rough they look in their grooves, and everywhere once they are too thin to see */
    blur: mix(float(1), square.mul(square).mul(square).max(end.abs().div(half)), shown).mul(isOver),
  }
}
/** how far a point lies from the nearest of a row of lines `size` apart */
const every = (distance: Float, size: number) => distance.sub(distance.div(size).round().mul(size))
/** a bead’s coverage, drawn a little fuller than it is, so its flanks are brass too */
const full = (cover: Float) => cover.mul(1.5).min(1)

/**
 * New marble for the Lobby: panels of four matched leaves, opened around the height the pictures hang at, between pilasters of reeded verde antico. Brass beads line them, a rondel sits under every bracket of the balcony, and broader reeds run along the foot of the walls.
 */
export default class ReededMarbleMaterial extends LobbyWallMaterial {
  constructor(part: StonePart) {
    super('Reeded marble')
    this.envMapIntensity = 1.6
    const plane = wallPlane()
    const {p} = plane
    const span = p.fwidth().max(0.00001).toVar()
    const pixel = span.x.max(span.y).toVar()
    const order = part === 'trim' ? this.trim(p, span) : this.panels(p, span)
    const {blur, brass, cut, dark, seam, shade, slope, tint: pick} = order
    const {dust, grit, sand} = grain(part === 'trim' ? positionWorld.xy.add(positionWorld.z.mul(vec2(0.82, -0.57))) : p)
    const {chalk, fissure, lode, strength, threads, tone} = cipollino(cut, {
      grit,
      pixel,
      sand,
    })
    const mica = lode.smoothstep(-0.02, 0.58)
    const rind = bandBy(lode.sub(0.42), 0.032, lode.fwidth().max(0.06)).mul(visibleDetail(pixel, 0.021))
    const tint = pick.mul(0.3).add(tone.mul(1.2)).add(0.3).clamp()
    const pale = mix(mix(color(hsl.integer(106, 20, 91)), color(hsl.integer(160, 27, 77)), tint), color(hsl.integer(166, 36, 48)), mica.mul(0.52).add(rind.mul(0.16)))
    const deep = mix(mix(color(hsl.integer(166, 46, 32)), color(hsl.integer(162, 35, 46)), tint), color(hsl.integer(172, 42, 16)), mica.mul(0.5))
    const path = fissure().toVar()
    const thread = insideBy(path.sub(strength.mul(0.0019)), pixel.mul(1.5).max(0.0008)).mul(strength).mul(visibleDetail(pixel, 0.026))
    const halo = path.smoothstep(0, 0.05).oneMinus().mul(strength)
    const spar = halo.mul(0.26).add(thread.mul(0.5)).add(threads.mul(0.3)).min(1)
    let stone = mix(pale, deep, dark)
    stone = mix(stone.mul(chalk.add(1)), color(hsl.integer(104, 15, 94)), spar.mul(dark.mul(-0.55).add(1)))
    stone = stone.mul(dust.add(1)).mul(shade).mul(seam.mul(-0.5).add(1))
    const metal = color(0xFF_D9_83).mul(dust.mul(1.2).add(1))
    this.colorNode = mix(stone, metal, brass)
    this.roughnessNode = mix(float(0.31).add(mica.mul(0.08)).add(dust.mul(0.8)).add(seam.mul(0.3)).add(blur.mul(0.24)), float(0.3).add(dust.mul(0.5)), brass).clamp(0.2, 0.8)
    this.metalnessNode = brass.mul(0.52)
    this.normalNode = plane.normal(slope, dust.mul(0.00006))
  }

  /** The walls themselves. The veins are measured from the middle of the panel a point lies in, the moldings from the axis of the nearest pilaster. */
  private panels(p: Point, span: Point) {
    const rise = p.y
    const wall = alongWall()
    const {at, flow, isLong, isNorth, side} = wall
    const isUpper = rise.greaterThan(behindCornice)
    const below = insideBy(rise.sub(behindCornice), span.y)
    // Over an arched doorway a plain keystone takes the place of a pilaster.
    const isKeystone = isLong.and(at.sub(doorAxis).abs().lessThan(0.6))
    const offset = at.sub(select(isKeystone, doorAxis, wall.nearest(pilasters))).toVar()
    const beside = select(isKeystone, offset.abs().add(rise.sub(lintel).mul(-0.11)), offset.abs()).toVar()
    const inPilaster = insideBy(beside.sub(pilaster), span.x).mul(below)
    const reeded = select(isKeystone, float(0), inPilaster).toVar()
    const level = rise.sub(middle).abs().sub(middle - sill).toVar()
    const inDado = insideBy(rise.sub(sill), span.y)
    const inFrieze = insideBy(float(lintel).sub(rise), span.y).mul(below)
    const inField = insideBy(level, span.y)
    const shafts = reeds(vec2(offset, rise), span, reed, sill + 0.05, lintel - 0.05)
    const foot = reeds(p, span, dadoReed, defaultBaseboardHeight + 0.045, sill - 0.105)
    const upright = bead(beside, span.x, pilaster + 0.011, 0.011)
    const rail = bead(level, span.y, 0.016, 0.014)
    const fine = bead(level, span.y, 0.052, 0.006)
    const disc = vec2(at.sub(wall.nearest(rondels)).mul(flow), rise.sub((lintel + corniceFoot) / 2 + 0.024)).toVar()
    const radius = disc.length().max(0.0001)
    const around = span.x.max(span.y)
    const ring = bead(radius, around, 0.148, 0.015)
    const boss = insideBy(radius.sub(0.088), around).mul(below)
    // On the north wall above the cornice, a band of dark stone follows the vault and another the rose.
    const lunette = below.oneMinus().mul(float(isNorth))
    const arcs = [[vec2(p.x, rise.sub(lobbyVault.springY)).length().sub(halfSpan - lobbyVault.rib.depth - 0.12), 0.12], [vec2(p.x, rise.sub(lobbyVault.springY + rose.rise)).length().sub(rose.radius + 0.63), 0.09]] as const
    const bands = arcs.map(([distance, half]): Float => bandBy(distance, half, around)).reduce((sum, band) => sum.max(band)).mul(lunette)
    const lines = arcs.map(([distance, half]): Float => bandBy(distance.abs().sub(half + 0.012), 0.01, around)).reduce((sum, line) => sum.max(line)).mul(lunette)
    const brass = full(upright.cover).mul(inField).max(full(rail.cover).max(full(fine.cover)).mul(below)).max(full(ring.cover).max(boss).mul(below)).max(lines)
    // A joint carries the casing of a doorway or a window on up to the frieze, where the next panel begins.
    const joint = at.sub(wall.nearest(panelEdges))
    // Four leaves meet in the middle of a panel. Above the cornice they are as large as the lunette and only meet under the crown of the vault.
    const center = select(isUpper, 0, wall.between(panelEdges)).toVar()
    const leaf = vec2(at.sub(center).mul(flow), rise.sub(middle)).toVar()
    const clear = insideBy(float(pilaster).sub(beside), span.x).mul(inField)
    const seam = mix(
      bandBy(leaf.x, 0.0012, span.x).max(bandBy(leaf.y, 0.0012, span.y)).max(bandBy(joint, 0.002, span.x)).mul(clear),
      bandBy(every(p.x, slabWidth), 0.0012, span.x).max(bandBy(every(rise.sub(lobbyVault.springY), slabHeight), 0.0012, span.y)).mul(bands.oneMinus()),
      lunette,
    )
    // The darker stone around the panels runs on along the whole wall instead, in one piece.
    const isMatched = isUpper.or(level.lessThan(0).and(beside.greaterThan(pilaster)))
    const mirror = select(isMatched, leaf.sign(), vec2(1)).toVar()
    const fold = (v: Point) => vec3(v.mul(mirror), 0)
    const id = side.mul(1000).add(center.mul(10).round()).add(501)
    const pick = (stream: number) => select(isMatched, hash(id.add(stream * 10_007)), hash(side.add(stream * 10_007)))
    // The field looks set back from the stone around it, with its shade along the edges.
    const inset = beside.sub(pilaster).min(level.negate()).smoothstep(0, 0.07).mul(0.22).add(0.78)
    const radial = disc.div(radius).mul(ring.rise.mul(0.014).sub(boss.mul(radius).mul(5)))
    const shaft = vec2(shafts.fall.x.mul(flow), shafts.fall.y).negate().mul(reeded).mul(inField)
    const tilt = shaft
      .sub(foot.fall.mul(inDado))
      .add(vec2(upright.rise.mul(0.011).mul(inField).mul(offset.sign()).mul(flow), rail.rise.mul(0.014).add(fine.rise.mul(0.006)).mul(leaf.y.sign()).mul(below)))
      .add(radial.mul(below))
    return {
      cut: {
        point: fold(select(isMatched, leaf, p)).add(vec3(pick(0), pick(1), pick(2)).mul(101)).toVar(),
        // From the whole wall, before it was folded into panels.
        dx: fold(p.dFdx()).toVar(),
        dy: fold(p.dFdy()).toVar(),
        rake: pick(6).mul(0.6).add(0.5),
      },
      tint: pick(4),
      dark: inDado.max(inPilaster).max(inFrieze).max(bands),
      brass,
      seam,
      shade: mix(float(1), inset, clear).mul(mix(float(1), shafts.shade, reeded.mul(inField))).mul(mix(float(1), foot.shade, inDado)),
      slope: tilt,
      // The broad reeds are only rubbed, not polished, or each would catch the lamps in a spark of its own.
      blur: shafts.blur.mul(reeded).mul(inField).add(foot.blur.mul(0.5).add(0.7).mul(inDado)),
    }
  }

  /** The moldings around the field: reeds along the cornice, a bead around every doorway and a wire along the baseboard. */
  private trim(p: Point, span: Point) {
    const rise = p.y
    const front = normalGeometry.z.smoothstep(0.9, 0.98)
    const {distance, outward} = openingDistance()
    const width = outward.abs().dot(span).max(0.0001)
    const casing = insideBy(distance.sub(0.171), width).mul(front)
    const [outside, hollow, wire] = [bead(distance, width, 0.139, 0.017), bead(distance, width, 0.05, 0.026), bead(distance, width, 0.1, 0.0085)]
    const upper = corniceTop - corniceBands[1].height
    const inCornice = insideBy(float(upper).sub(rise), span.y).mul(insideBy(rise.sub(corniceTop), span.y)).mul(front)
    const course = corniceBands[1].height / 3
    const across = rise.sub(upper).div(course).fract().sub(0.5).mul(2)
    const shown = visibleDetail(span.y, course)
    const foot = bead(rise, span.y, 0.175, 0.009)
    const lip = bead(rise, span.y, upper - 0.018, 0.01)
    const beyond = casing.oneMinus()
    const groove = across.abs().smoothstep(0.66, 1)
    return {
      cut: {
        point: positionWorld,
        dx: positionWorld.dFdx().toVar(),
        dy: positionWorld.dFdy().toVar(),
        rake: float(0.8),
      },
      tint: float(0.5),
      dark: float(1),
      brass: full(wire.cover).mul(casing).max(full(foot.cover).max(full(lip.cover).mul(front)).mul(beyond)),
      seam: float(0),
      shade: groove.mul(groove).mul(-0.45).mul(shown).mul(inCornice).add(1).mul(hollow.cover.mul(-0.26).mul(casing).add(1)),
      slope: outward.mul(outside.rise.mul(0.014).sub(hollow.rise.mul(0.014)).add(wire.rise.mul(0.0085)).mul(casing))
        .add(vec2(0, across.div(float(1.2).sub(across.mul(across)).sqrt()).mul(-0.7).mul(shown).mul(inCornice).add(foot.rise.mul(0.009).add(lip.rise.mul(0.01).mul(front)).mul(beyond)))),
      blur: float(0),
    }
  }
}
