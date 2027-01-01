import type {StonePart} from './ashlar.ts'
import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {atan, color, float, mix, normalGeometry, select, texture, vec2} from 'three/tsl'

import lobby from '#src/lib/gallery/lobby.ts'
import lobbyVault from '#src/lib/gallery/lobbyVault.ts'
import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'

import {size as trowelSize} from '../antechamber/trowel.ts'
import bead from '../bead.ts'
import {insideBy, visibleDetail} from '../filters.ts'
import pixelField from '../pixelFields/index.ts'
import {bandBy} from '../walls/localWallPlane.ts'
import {wallPlane} from '../walls/wallPlane.ts'
import alongWall from './alongWall.ts'
import LobbyWallMaterial from './base/LobbyWallMaterial.ts'
import grain from './grain.ts'
import openingDistance from './openings.ts'
import {behindCornice, corniceFoot, lintel, setting, sill} from './order.ts'
import {sunRadius, suns} from './rhythm.ts'

type Float = Node<'float'>
type Point = Node<'vec2'>

const {rose} = lobbyVault
const roseHeight = lobbyVault.springY + rose.rise
/** the radius of the disc in the middle of a sun and of the brass boss it rises from, in the proportions of the balcony’s ironwork */
const [core, boss] = [0.51, 0.12]
/** how far the rays around a doorway reach, from its opening, and those around the rose window, from its middle */
const [doorHoop, roseHoop] = [0.34, 3.5]
/** Every other ray lies on the axis of a spoke, of the rose window as well as of the balcony’s fanlights. */
const ray = Math.PI / rose.spokes
/** how high a block along the jambs of an arch is, which carry its rays on down to the dado */
const block = ray * (lobby.sideDoorWidth / 2 + doorHoop * 0.7)
/** The hollows and the shine the trowel left, with the grain of the lime. */
function burnish(p: Point) {
  const strokes = pixelField('trowel', {
    width: trowelSize,
    height: trowelSize,
    blank: [128, 128, 128, 128],
    anisotropy: graphicsProfile.surfaceAnisotropy,
  })
  const {dust, grit, sand} = grain(p)
  const broad = texture(strokes, p.mul(0.31).add(grit.ba.mul(0.012))).sub(0.5)
  const close = texture(strokes, vec2(p.y.negate(), p.x).mul(0.73)).sub(0.5)
  return {
    dust,
    grit,
    sand,
    stroke: broad.r.add(close.r.mul(0.7)),
    polish: broad.g.add(close.g.mul(0.8)),
    hollow: broad.ba.add(close.ab.mul(vec2(1, -1)).mul(0.7)),
  }
}
/** a brass rod’s coverage, drawn a little fuller than it is, so its flanks are brass too */
const full = (cover: Float) => cover.mul(1.5).min(1)

/**
 * The Lobby’s own ironwork drawn across its walls: the sunrise of the balcony’s railing, as tall as a doorway, in burnished stucco with brass let in.
 *
 * A sun rises under every other bracket of the balcony and out of every corner. The arched doorways and the rose window are suns themselves, whose rays lie on the axes of its spokes. Between them the stucco stays plain, for the pictures.
 */
export default class FanlightStuccoMaterial extends LobbyWallMaterial {
  constructor(part: StonePart) {
    super('Fanlight stucco')
    const plane = wallPlane()
    const {p} = plane
    const span = p.fwidth().max(0.00001).toVar()
    const {dust, grit, hollow, polish, sand, stroke} = burnish(p)
    const pixel = span.x.max(span.y)
    const {inlay, surround, wireSlope} = setting(part)
    const pattern = part === 'trim' ? this.moldings(p, span) : this.suns(p, span, surround)
    const wires = inlay().max(pattern.brass).toVar()
    const coat = pattern.coat.mul(stroke.mul(0.17).add(dust.mul(0.6)).add(grit.b.mul(0.08)).add(1)).mul(pattern.shade)
    const edge = inlay(0.0022).sub(inlay()).mul(-0.5).add(1)
    const metal = color(0xFF_D9_83).mul(dust.mul(1.3).add(1))
    this.colorNode = mix(coat.mul(edge), metal, wires)
    this.roughnessNode = mix(pattern.roughness.sub(polish.mul(0.24)).add(dust.mul(0.6)), float(0.3).add(sand.a.mul(0.14)), wires).clamp(0.2, 0.9)
    this.metalnessNode = wires.mul(0.5)
    const tooth = hollow.mul(0.12).mul(visibleDetail(pixel, 0.05)).add(grit.rg.add(sand.gr.mul(0.7)).mul(0.05).mul(visibleDetail(pixel, 0.014)))
    this.normalNode = plane.normal(tooth.mul(wires.oneMinus()).add(pattern.slope).add(wireSlope(0.85)))
  }

  /** Cream lime like the vault’s stone, run into moldings around the doorways. */
  private moldings(p: Point, span: Point) {
    const {distance, outward} = openingDistance()
    const width = outward.abs().dot(span).max(0.0001)
    const casing = insideBy(distance.sub(0.171), width).mul(normalGeometry.z.smoothstep(0.9, 0.98))
    const [outer, cove, inner] = [bead(distance, width, 0.142, 0.016), bead(distance, width, 0.085, 0.034), bead(distance, width, 0.026, 0.013)]
    const lime: Node<'vec3'> = color(hsl.integer(90, 27, 85)).rgb
    return {
      coat: lime,
      brass: float(0) as Float,
      roughness: float(0.5) as Float,
      shade: cove.cover.mul(-0.2).mul(casing).add(p.y.smoothstep(0, 0.07).mul(0.24).add(0.76)) as Float,
      slope: outward.mul(outer.rise.mul(0.013).sub(cove.rise.mul(0.017)).add(inner.rise.mul(0.01)).mul(casing)) as Point,
    }
  }

  private suns(p: Point, span: Point, surround: Float) {
    const wall = alongWall()
    const isUpper = p.y.greaterThan(behindCornice)
    const isRose = isUpper.and(wall.isNorth)
    const opening = openingDistance()
    // A doorway is a sun around the center of its arch, and the rose window one around its own.
    const isDoor = opening.isArch.and(opening.distance.lessThan(doorHoop + 0.1))
    const isJamb = isDoor.and(opening.isCurved.not())
    const sunFrom = vec2(wall.at.sub(wall.nearest(suns)).mul(wall.flow), p.y.sub(sill))
    const from = select(isUpper, p.sub(vec2(0, roseHeight)), select(isDoor, vec2(opening.x, opening.over), sunFrom)).toVar()
    const radius = from.length().max(0.001).toVar()
    const outward = select(isDoor, opening.outward, from.div(radius)).toVar()
    const across = select(isJamb, vec2(0, 1), vec2(from.y.negate(), from.x).div(radius)).toVar()
    // How wide a pixel is along a hoop’s radius and along its curve. Nothing here is taken from the angle, which jumps.
    const out = outward.abs().dot(span).toVar()
    const round = across.abs().dot(span).toVar()
    const turn = select(isJamb, opening.over.div(block), atan(from.y, from.x).div(ray)).add(0.5).toVar()
    const nearest = turn.round()
    const border = select(isJamb, turn.sub(nearest).mul(block), turn.sub(nearest).mul(ray).sin().mul(radius)).toVar()
    const isLight = turn.floor().mod(2).abs().lessThan(0.5)
    // Lit and shaded rays meet in the middle of a pixel, and far away in the middle of their tones.
    const edge = border.abs().div(round).min(0.5)
    const lightness = select(isLight, edge, edge.negate()).add(0.5)
    // How far a point lies outside its sun, which is none at all on the walls above the cornice but the north’s.
    const rim = select(isRose, radius.sub(roseHoop), select(isUpper, 10, select(isDoor, opening.distance.sub(doorHoop), radius.sub(sunRadius)))).toVar()
    const plain = surround.oneMinus()
    const inside = insideBy(rim, out).mul(plain).toVar()
    const rising = select(isUpper.or(isDoor), float(0), float(1)).mul(plain)
    const disc = insideBy(radius.sub(core), out).mul(rising)
    const hub = insideBy(radius.sub(boss), out).mul(rising)
    const rod = (distance: Float, width: Float, size: number) => bead(distance, width, 0, size)
    const hoopRod = rod(rim, out, 0.011)
    const coreRod = rod(radius.sub(core), out, 0.009)
    const spokeRod = rod(border, round, 0.005)
    const spokes = inside.mul(disc.oneMinus())
    const brass = full(hoopRod.cover).mul(plain).max(full(coreRod.cover).mul(rising)).max(full(spokeRod.cover).mul(spokes)).max(hub)
    // A frieze of the rose window’s small rings.
    const step = 0.5
    const link = vec2(p.x.div(step).add(0.5).fract().sub(0.5).mul(step), p.y.sub((lintel + corniceFoot) / 2 + 0.03)).toVar()
    const linkRadius = link.length().max(0.001)
    const pixel = span.x.max(span.y)
    const frieze = insideBy(float(lintel).sub(p.y), span.y).mul(surround)
    const chain = full(rod(linkRadius.sub(0.135), pixel, 0.008).cover).max(insideBy(linkRadius.sub(0.03), pixel)).max(bandBy(link.y, 0.0035, span.y).mul(insideBy(float(0.143).sub(linkRadius), pixel))).mul(frieze)
    const pale = color(hsl.integer(124, 23, 88))
    const celadon = color(hsl.integer(152, 27, 82))
    const sea = color(hsl.integer(163, 29, 77))
    const bottle = color(hsl.integer(167, 37, 57))
    const deep = color(hsl.integer(169, 50, 27))
    // The suns of the doorways and the rose have less room, so they shine brighter.
    const rays = mix(select(isDoor.or(isRose), color(hsl.integer(165, 33, 64)), sea), pale, lightness)
    const coat = mix(mix(mix(celadon, rays, inside), bottle, disc), deep, surround)
    const swell = radius.div(boss).min(1)
    const rods = outward.mul(hoopRod.rise.mul(0.0095).mul(plain).add(coreRod.rise.mul(0.0075).mul(rising)).sub(hub.mul(swell).mul(0.6))).add(across.mul(spokeRod.rise.mul(0.0045)).mul(spokes))
    return {
      coat,
      brass: brass.max(chain).mul(float(isUpper.and(isRose.not())).oneMinus()) as Float,
      // Every other ray is left matte, so the suns also show by their shine alone.
      roughness: mix(mix(float(0.42), mix(float(0.52), float(0.33), lightness), inside), float(0.33), surround.max(disc)) as Float,
      shade: float(1) as Float,
      slope: rods as Point,
    }
  }
}
