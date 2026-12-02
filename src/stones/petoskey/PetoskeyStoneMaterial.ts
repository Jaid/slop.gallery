import hsl from 'okhsl'
import {atan, color, float, mix, mx_cell_noise_vec3, mx_noise_float, mx_noise_vec3, positionGeometry, select, vec2} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, insideBy, visibleDetail} from '#src/lib/materials/filters.ts'
import getStudioEnvironment from '#src/lib/materials/getStudioEnvironment.ts'

import {periodicBand, pixelSpan, stoneGrain} from '../lib/solidDetail.ts'

/** Polished Petoskey stone. Cutting across a fossil coral colony reveals the eyes and radial partitions of its corallites; cutting along it reveals the ladder of floors in the same tubes. */
export default class PetoskeyStoneMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({
      envMap: getStudioEnvironment(),
      envMapIntensity: 0.38,
      roughness: 0.22,
    })
    this.name = 'Petoskey fossil coral'
    const p = positionGeometry
    const footprint = pixelSpan()
    const grain = stoneGrain(footprint, 270)
    const spacing = 0.031
    // Gently diverging tubes. Their course wanders through the solid, not across the UVs of the cut face.
    const drift = mx_noise_vec3(p.mul(1.5)).xy.mul(0.13)
    const across = vec2(p.x.add(p.z.mul(0.25)), p.y.sub(p.z.mul(0.46))).add(drift)
    const field = across.div(spacing).add(mx_noise_vec3(across.mul(12)).xy.mul(0.61))
    // Two staggered rectangular lattices together form a triangular lattice. The nearest of their two centers
    // gives a hexagonal tube without a neighbor search. Deforming the whole field also deforms the shared walls.
    const period = vec2(1, Math.sqrt(3))
    const grid = field.div(period)
    const a = grid.fract().sub(0.5).mul(period)
    const b = grid.add(0.5).fract().sub(0.5).mul(period)
    const local = select(a.dot(a).lessThan(b.dot(b)), a, b).toVar()
    const id = field.sub(local).mul(vec2(2, 2 / Math.sqrt(3))).round()
    const specimen = mx_cell_noise_vec3(id)
    const extent = local.x.abs().max(local.abs().dot(vec2(0.5, Math.sqrt(3) / 2))).mul(2)
    const span = field.fwidth()
    const pixel = span.x.max(span.y).max(0.00001)
    const visible = visibleDetail(pixel, 1)
    const wall = insideBy(float(1).sub(extent).sub(0.058), pixel.mul(2))
    const core = specimen.z.mul(0.15).add(0.15)
    const eye = extent.smoothstep(core, core.add(0.22)).oneMinus()
    // The thin radial septa lose contrast first. Use the circumference per spoke for filtering, not the
    // derivative of the wrapped polar angle, which jumps along a radius and at every cell boundary.
    const pairs = specimen.x.mul(5).floor().add(11)
    const azimuth = atan(local.y, local.x.add(1e-8)).mul(1 / (2 * Math.PI))
    const angle = azimuth.mul(pairs).add(specimen.y).add(extent.mul(0.24))
    const anglePixel = pixel.mul(pairs).div(local.length().max(0.04).mul(2 * Math.PI))
    // The major septa reach toward the eye; every intervening septum stops short of it.
    const ribs = periodicBand(angle, 0.14, anglePixel).add(periodicBand(angle.add(0.5), 0.09, anglePixel).mul(extent.smoothstep(0.44, 0.66)))
    const along = p.z.add(p.y.mul(0.46)).sub(p.x.mul(0.25))
    const floors = periodicBand(along.div(0.008).add(specimen.z).sub(extent.pow2().mul(0.38)), 0.1, footprint.div(0.008))
    const grit = stoneGrain(footprint, 83)
    const matrix = mx_noise_float(p.mul(2.7).add(15)).add(mx_noise_float(p.mul(9)).mul(0.23)).add(grit.mul(0.15))
    const contactWidth = matrix.fwidth().max(0.024)
    const colony = insideBy(float(-0.57).sub(matrix), contactWidth)
    const limestone = mix(color(hsl.integer(62, 16, 43)), color(hsl.integer(84, 17, 69)), mx_noise_float(p.mul(4.1)).add(grit.mul(0.81)).smoothstep(-0.6, 0.55))
    const infill = mix(color(hsl.integer(61, 25, 45)), color(hsl.integer(75, 25, 66)), specimen.y.mul(0.63).add(grit.mul(0.23)).add(0.17))
    const cup = mix(infill, color(hsl.integer(55, 24, 29)), eye.mul(0.93).add(extent.smoothstep(0.73, 0.94).mul(0.48)))
    const skeleton = wall.max(ribs.mul(eye.oneMinus()).mul(0.85)).max(floors.mul(0.36))
    const fossil = mix(cup, color(hsl.integer(82, 21, 79)), skeleton)
    // Only fragments of the pale walls survive at the edge of a colony in the surrounding sediment.
    const relics = insideBy(float(-0.73).sub(matrix), contactWidth).mul(wall).mul(visible)
    const rubble = grit.smoothstep(0.17, 0.44).mul(0.6)
    const host = mix(limestone, color(hsl.integer(76, 17, 76)), relics.mul(0.56).max(rubble))
    this.colorNode = mix(host, mix(color(hsl.integer(74, 20, 61)), fossil, visible), colony).mul(grain.mul(0.07).add(1))
    this.roughnessNode = float(0.33).sub(colony.mul(0.1)).sub(skeleton.mul(colony).mul(visible).mul(0.065)).add(grain.mul(0.04))
    this.normalNode = heightNormal(grain.mul(0.000032).add(wall.mul(visible).mul(colony).mul(0.000025)))
  }
}
