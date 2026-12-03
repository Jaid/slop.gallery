import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {float, max, min, mix, mx_noise_float, normalWorldGeometry, positionWorld, select, vec3} from 'three/tsl'
import {Color, MeshPhysicalNodeMaterial} from 'three/webgpu'

import {inside, visibleDetail, worldNormalToView} from './filters.ts'

const tone = (hex: number): Node<'vec3'> => {
  const {r, g, b} = new Color(hex)
  return vec3(r, g, b)
}
// The stair runner’s dyes, so the hall’s runner and the flight’s read as one weaver’s.
const palette = {
  charcoal: tone(hsl.integer(48, 14, 12)),
  cream: tone(hsl.integer(88, 52, 83)),
  ochre: tone(hsl.integer(77, 70, 62)),
  madder: tone(hsl.integer(24, 88, 30)),
  wine: tone(hsl.integer(20, 84, 17)),
  indigo: tone(hsl.integer(268, 52, 17)),
  sage: tone(hsl.integer(140, 30, 44)),
}

export type HallRunnerOptions = {
  /** the runner’s middle, in world x and z */
  center: readonly [x: number, z: number]
  /** its length, along world z */
  length: number
  /** how far apart its medallions follow each other, in meters */
  period: number
  /** where along it, in world z, one of its medallions centers */
  phase: number
  /** its width, in meters */
  width: number
}

/**
 * A long flat-woven runner down a hall along world z, in the kilim manner: a madder field carrying one stepped navy medallion per `period`, each centered on a lantern, small diamonds between them, and a border of a chain of ochre and charcoal diamonds between cream lines, all round, and a charcoal binding.
 *
 * Drawn on the top face of a thin box from world position, which it has to fill. Every motif edge is filtered against the pixel footprint, and the weave fades to its average before it could crawl. The box’s edges show the binding.
 */
export default class HallRunnerMaterial extends MeshPhysicalNodeMaterial {
  constructor({center: [centerX, centerZ], length, period, phase, width}: HallRunnerOptions) {
    super({
      // Pile scatters back toward the light and looks flatter than a Lambertian surface (EON).
      diffuseRoughness: 1,
      roughness: 0.95,
      envMapIntensity: 0.1,
    })
    const x = positionWorld.x.sub(centerX).toVar('runnerX')
    const z = positionWorld.z.toVar('runnerZ')
    const ax = x.abs()
    // Along the runner, folded into one medallion’s repeat round its middle.
    const local = z.sub(phase).div(period).add(0.5).fract().sub(0.5).mul(period).toVar('runnerLocal')
    const az = local.abs()
    const footprint = max(x.fwidth(), z.fwidth()).toVar('runnerFootprint')
    // Distance from the nearest edge, the long sides or the ends, and the coordinate along it.
    const sideEdge = float(width / 2).sub(ax)
    const endEdge = float(length / 2).sub(z.sub(centerZ).abs())
    const e = min(sideEdge, endEdge).toVar('runnerEdge')
    const along = select(sideEdge.lessThan(endEdge), z, x).toVar('runnerAlong')
    const band = (from: number, to: number) => inside(e.sub(from).negate()).mul(inside(e.sub(to)))
    const fieldHalf = width / 2 - 0.25
    // The medallion: a lozenge in rings round its middle.
    const reachX = fieldHalf - 0.05
    const reachZ = Math.min(period * 0.3, 1.2)
    const lozenge = ax.div(reachX).add(az.div(reachZ)).toVar('runnerLozenge')
    const ring = (radius: number) => lozenge.sub(radius).mul(Math.min(reachX, reachZ) * 0.7)
    let field: Node<'vec3'> = palette.madder
    // Faint vertical lines in the field, like the weft changing yarn.
    field = mix(field, palette.wine, inside(x.div(0.09).fract().sub(0.5).abs().mul(0.09).sub(0.006)).mul(visibleDetail(footprint, 0.02)).mul(0.35))
    field = mix(field, palette.charcoal, inside(ring(1)))
    field = mix(field, palette.cream, inside(ring(0.92)))
    field = mix(field, palette.indigo, inside(ring(0.85)))
    field = mix(field, palette.ochre, inside(ring(0.6)))
    field = mix(field, palette.wine, inside(ring(0.52)))
    field = mix(field, palette.sage, inside(ring(0.42)))
    field = mix(field, palette.cream, inside(ring(0.22)))
    field = mix(field, palette.madder, inside(ring(0.12)))
    // Small diamonds halfway between the medallions, and a pair of hooks pointing at each.
    const spot = ax.add(float(period / 2).sub(az))
    field = mix(field, palette.charcoal, inside(spot.sub(0.2)))
    field = mix(field, palette.ochre, inside(spot.sub(0.15)))
    field = mix(field, palette.cream, inside(spot.sub(0.06)))
    const hook = ax.sub(0.12).abs().add(az.sub(reachZ + 0.22).abs()).sub(0.06)
    field = mix(field, palette.ochre, inside(hook))
    // From afar the medallions’ thin rings give way to their woven average instead of crawling.
    field = mix(mix(palette.madder, palette.indigo, inside(ring(0.85)).mul(0.6)), field, visibleDetail(footprint, 0.06))
    // Border: a chain of diamonds, alternately charcoal and ochre, between cream lines.
    const borderFrom = 0.07
    const borderTo = 0.2
    const borderCenter = (borderFrom + borderTo) / 2
    const borderHalf = (borderTo - borderFrom) / 2 - 0.015
    const chain = 0.17
    const cell = along.div(chain).floor()
    const q = along.div(chain).fract().sub(0.5).abs().mul(chain)
    const diamond = q.div(chain / 2).add(e.sub(borderCenter).abs().div(borderHalf)).sub(1).mul(borderHalf)
    const alternate = cell.mod(2).lessThan(1)
    let border: Node<'vec3'> = palette.wine
    border = mix(border, select(alternate, palette.ochre, palette.charcoal), inside(diamond))
    border = mix(border, palette.cream, inside(diamond.add(0.03)))
    // From afar, the chain gives way to its woven average instead of crawling.
    border = mix(mix(palette.wine, mix(palette.ochre, palette.charcoal, 0.5), 0.4), border, visibleDetail(footprint, 0.12))
    let weave: Node<'vec3'> = field
    weave = mix(weave, palette.charcoal, band(0.2, 0.23))
    weave = mix(weave, palette.cream, band(0.2, 0.212))
    weave = mix(weave, border, band(borderFrom, borderTo))
    weave = mix(weave, palette.cream, band(0.052, borderFrom))
    weave = mix(weave, palette.charcoal, inside(e.sub(0.052)))
    // Wool: weft rows, single yarns, dye-lot drift (abrash) in long bands and a trodden path down the middle.
    const rows = x.mul(Math.PI * 2 / 0.006).sin().mul(0.5).add(0.5).mul(visibleDetail(footprint, 0.006))
    const yarn = mx_noise_float(vec3(x.mul(90), z.mul(260), 1.3)).mul(visibleDetail(footprint, 0.008))
    const abrash = mx_noise_float(vec3(x.mul(5), z.mul(0.5), 4.7))
    const trodden = min(ax.div(0.45), 1).oneMinus().mul(mx_noise_float(vec3(x.mul(2), z.mul(0.7), 8.2)).mul(0.5).add(0.5))
    const wool = weave.mul(rows.mul(0.08).add(yarn.mul(0.08)).add(abrash.mul(0.07)).add(0.96)).mul(trodden.mul(0.1).add(1))
    const top = normalWorldGeometry.y.greaterThan(0.5)
    const finished = select(top, wool, palette.charcoal.mul(0.8))
    this.colorNode = finished
    this.sheenNode = finished.mul(0.9)
    this.sheenRoughnessNode = float(0.6)
    const pile = vec3(mx_noise_float(vec3(x.mul(180), z.mul(180), 2.1)), 0, mx_noise_float(vec3(x.mul(180), z.mul(180), 6.5))).mul(0.18).mul(visibleDetail(footprint, 0.01))
    const rowTilt = vec3(x.mul(Math.PI * 2 / 0.006).cos().mul(0.12).mul(visibleDetail(footprint, 0.006)), 0, 0)
    this.normalNode = worldNormalToView(select(top, normalWorldGeometry.add(pile).add(rowTilt), normalWorldGeometry).normalize())
  }
}
