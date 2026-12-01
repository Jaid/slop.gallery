import {color, float, max, mix, mx_cell_noise_float, mx_noise_float, positionWorld, select, vec2} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {corridorBays, corridorHall} from '#src/lib/gallery/corridorHall.ts'

import {heightNormal, inside, insideBy, line, visibleDetail} from '../filters.ts'
import {lightIndoors} from '../lights/index.ts'
import {corridorJointDistance} from './hallFinish.ts'

const windowBay = corridorBays.find(({kind}) => kind === 'window')!
const station = corridorBays.find(({kind}) => kind === 'meridian')!

/** Silky mineral plaster on a dado of individually glazed faience. The sill around the Lodge window sets the datum. */
export default class CorridorWallMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({
      envMapIntensity: 0.38,
      roughness: 0.8,
    })
    const {dado, floorY, north} = corridorHall
    const y = positionWorld.y.sub(floorY).toVar('corridorWallY')
    const z = positionWorld.z.sub(north)
    const tile = vec2(z.div(0.154), y.div(dado / 4))
    const within = tile.fract()
    const edge = within.min(within.oneMinus()).mul(vec2(0.154, dado / 4))
    const seam = edge.x.min(edge.y)
    const pixel = max(z.fwidth(), y.fwidth())
    const grout = insideBy(float(0.0025).sub(seam), pixel).mul(visibleDetail(pixel, 0.048))
    const tileFace = seam.smoothstep(0.002, 0.016).mul(visibleDetail(pixel, 0.08))
    const tileTint = mx_cell_noise_float(tile.floor()).toVar('faienceTileTint')
    const cloud = mx_noise_float(vec2(z.mul(9), y.mul(4)))
    const glaze = mix(color('#215450'), color('#498076'), tileTint).mul(cloud.mul(0.14).add(0.92))
    const green = mix(glaze, color('#182a29'), grout)
    const soft = mx_noise_float(vec2(z.mul(1.4), y.mul(2.5))).mul(0.16).add(0.94)
    const grain = mx_noise_float(vec2(z, y).mul(160)).mul(visibleDetail(pixel, 0.008))
    const joint = corridorJointDistance(positionWorld.z).toVar('corridorPanelJoint')
    // Broad recessed plaster panels, with a notched corner near each pier and a darker rim below the cove.
    const panelEdge = max(float(0.31).sub(joint), max(float(dado + 0.13).sub(y), y.sub(2.59)))
    const corner = float(0.49).sub(joint).add(y.sub(1.99).abs().sub(0.43)).mul(0.7071)
    const outline = panelEdge.max(corner)
    const inWindowBay = positionWorld.x.greaterThan(corridorHall.x).and(positionWorld.z.greaterThan(windowBay.start)).and(positionWorld.z.lessThan(windowBay.end))
    const plain = select(inWindowBay.or(positionWorld.z.greaterThan(station.start).and(positionWorld.z.lessThan(station.end))), float(0), float(1))
    const panel = inside(outline).mul(plain)
    const reveal = line(outline, 0.007).mul(plain)
    const lime = mix(color('#a59780'), color('#bfb199'), panel).mul(soft.add(grain.mul(0.043)))
      .mul(reveal.mul(-0.2).add(1))
    // A higher frieze in the window bay clears the head instead of running through its casing.
    const frieze = inside(select(inWindowBay, float(2.814), float(2.67)).sub(y))
    const cornice = line(y.sub(select(inWindowBay, float(2.829), float(2.7))), 0.008).max(line(y.sub(select(inWindowBay, float(2.853), float(2.823))), 0.01))
    const lower = inside(y.sub(dado + 0.036))
    const skirting = inside(y.sub(0.13))
    const fascia = cornice.max(line(y.sub(dado + 0.009), 0.015)).max(line(y.sub(0.134), 0.007))
    // The thin bright sill above the faience caps a darker ceramic strip, level with the real sill.
    const wall = mix(mix(lime, color('#3d6761'), frieze), green, lower)
      .mul(joint.smoothstep(0.15, 0.47).mul(0.23).add(0.77))
    this.colorNode = mix(mix(wall, color('#273631'), skirting), color('#b08b5f'), fascia)
    this.normalNode = heightNormal(tileFace.mul(0.0023).mul(lower).mul(skirting.oneMinus()).add(grain.mul(0.00055)).sub(panel.mul(0.0016)))
    this.roughnessNode = mix(mix(float(0.79), float(0.35).add(tileTint.mul(0.14)).add(grout.mul(0.17)), lower), float(0.29), fascia)
    this.metalnessNode = fascia.mul(0.57)
    lightIndoors(this)
  }
}
