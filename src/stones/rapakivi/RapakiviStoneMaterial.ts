import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {color, float, max, mix, mx_fractal_noise_float, mx_noise_float, mx_noise_vec3, positionGeometry, select} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, insideBy, line, visibleDetail} from '#src/lib/materials/filters.ts'

import {cellRandom, cellSeed, voronoiCell} from '../lib/cells.ts'
import {randomDirection} from '../lib/crystals.ts'

type Float = Node<'float'>
type Vec3 = Node<'vec3'>

const unit = (node: Float) => node.mul(0.5).add(0.5)
/** the lattice the ovoids grow on, one to most cells, in meters */
const ovoidSpacing = 0.065
/** the lattice of the crystals of the groundmass between them */
const grainSpacing = 0.008

/**
 * Rapakivi granite from the Wiborg batholith on the Gulf of Finland, sold as Baltic Brown and used for the columns of St Isaac’s Cathedral: round ovoids of orange-brown potassium feldspar a few centimeters across, most of them wrapped in a ragged mantle of pale gray-green plagioclase, set in a coarse groundmass of smoky, near-black quartz, black hornblende and biotite and smaller feldspars. Its Finnish name means crumbly stone, for how it weathers; polished, it is as hard and glossy as any granite.
 *
 * The ovoids are spheres round the seeds of a jittered lattice, kept within their cells (`voronoiCell`), so they crowd one another without merging, a little lumpy, and cut on every face, so a corner shows the same one round it. The groundmass is a second, finer Voronoi packing. Mapped in the meters of the geometry. Where the grains of the groundmass get too small for the pixels, they fade to the brown they make from afar.
 */
export default class RapakiviStoneMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({
      roughness: 0.1,
      envMapIntensity: 0.9,
    })
    this.name = 'Rapakivi granite'
    const p = positionGeometry
    const footprint = max(p.x.fwidth(), max(p.y.fwidth(), p.z.fwidth())).toVar('rapakiviFootprint')
    const meters = (field: Float) => field.div(field.fwidth().max(1e-7)).mul(footprint)
    // The groundmass: quartz from smoky gray to black, black mafics with bronze biotite, and small feldspars.
    const grainLattice = p.div(grainSpacing).add(mx_noise_vec3(p.mul(60)).mul(0.3))
    const grain = voronoiCell(grainLattice).toVar('rapakiviGrain')
    const grainRandom = cellRandom(grain.xyz, 4).toVar('rapakiviGrainRandom')
    const grainSharp = visibleDetail(footprint, grainSpacing * 0.8)
    const quartz = mix(color(hsl.integer(75, 5, 28)), color(hsl.integer(70, 8, 44)), grainRandom.y)
    const mafic = mix(color(hsl.integer(270, 5, 8)), color(hsl.integer(68, 30, 22)), grainRandom.y.smoothstep(0.75, 0.95))
    const smallFeldspar = mix(color(hsl.integer(45, 50, 46)), color(hsl.integer(40, 46, 36)), grainRandom.y)
    const grainColor = select(grainRandom.x.lessThan(0.4), quartz, select(grainRandom.x.lessThan(0.62), mafic, smallFeldspar))
    // Thin dark boundaries where the grains meet.
    const boundary = insideBy(grain.w.sub(0.04), footprint.div(grainSpacing)).mul(grainSharp)
    const groundAverage = color(hsl.integer(52, 25, 31))
    const ground: Vec3 = mix(groundAverage, grainColor.mul(boundary.mul(-0.35).add(1)), grainSharp)
    // The ovoids, in lattice units: almost every cell holds one, of every size, most of them mantled.
    const lattice = p.div(ovoidSpacing).add(mx_noise_vec3(p.mul(7)).mul(0.25)).toVar('rapakiviLattice')
    const cell = voronoiCell(lattice).toVar('rapakiviCell')
    const random = cellRandom(cell.xyz).toVar('rapakiviOvoid')
    const random2 = cellRandom(cell.xyz, 1)
    const toSeed = lattice.sub(cellSeed(cell.xyz))
    const reach = toSeed.length()
    const lump = mx_noise_float(lattice.mul(2.2).add(random.mul(30))).mul(0.08)
    const radius = random.y.pow(0.6).mul(0.22).add(0.28).add(lump)
    // Most are mantled, the mantle ragged and thicker on one side.
    const side = toSeed.div(reach.max(1e-4)).dot(randomDirection(random2.zxy))
    const ragged = mx_noise_float(lattice.mul(9).add(random2.mul(40))).mul(0.025)
    const mantle = select(random2.x.lessThan(0.75), random2.y.mul(0.09).add(0.07).mul(side.mul(0.35).add(0.85)).add(ragged).max(0), float(0))
    const present = select(random.x.lessThan(0.93), float(1), float(0))
    const pixel = footprint.div(ovoidSpacing)
    // Kept within its cell, so ovoids crowd one another without merging.
    const clip = float(0.02).sub(cell.w)
    const inOvoid = insideBy(max(reach.sub(radius.add(mantle)), clip), pixel).mul(present).toVar('rapakiviInOvoid')
    const inCore = insideBy(max(reach.sub(radius), clip), pixel).mul(present)
    // The core: orange-brown orthoclase, a Carlsbad twin of two halves a shade apart, clouded, cleaved by faint parallel lines and dusted with inclusions of the dark minerals.
    const twin = select(toSeed.dot(randomDirection(random2)).lessThan(0), float(0.92), float(1.04))
    const coreCloud = unit(mx_fractal_noise_float(lattice.mul(3).add(random2.mul(40)), 3, 2, 0.5))
    const cleavage = line(meters(lattice.dot(randomDirection(random.zxy)).mul(Math.PI * 2 * 9).sin()), 0.0002).mul(visibleDetail(footprint, 0.002))
    const core = mix(color(hsl.integer(46, 58, 50)), color(hsl.integer(38, 54, 40)), random.z).mul(coreCloud.mul(0.3).add(0.85)).mul(twin).mul(cleavage.mul(-0.12).add(1))
    const speck = unit(mx_noise_float(p.mul(450).add(random.mul(90)))).smoothstep(0.78, 0.86).mul(visibleDetail(footprint, 0.002))
    const coreColor = mix(core, color(hsl.integer(60, 8, 12)), speck.mul(0.8))
    // The mantle: pale gray-green oligoclase, a little sericitized, clouded and finely grained.
    const mantleGrain = mix(float(0.5), unit(mx_noise_float(p.mul(300).add(random2.mul(70)))), visibleDetail(footprint, 0.003))
    const mantleColor = mix(color(hsl.integer(120, 14, 60)), color(hsl.integer(95, 11, 70)), random2.z).mul(coreCloud.mul(0.2).add(0.9)).mul(mantleGrain.mul(0.16).add(0.92))
    const ovoid = mix(mantleColor, coreColor, inCore.div(inOvoid.max(1e-4)).clamp())
    // Only the groundmass fades from afar; the ovoids are large enough to stay sharp anywhere in the room.
    this.colorNode = mix(ground, ovoid, inOvoid)
    this.roughnessNode = float(0.1).add(boundary.mul(0.05)).add(grainRandom.x.smoothstep(0.45, 0.5).mul(0.02).mul(inOvoid.oneMinus()))
    this.normalNode = heightNormal(boundary.mul(-0.000008).add(inOvoid.mul(0.000004)).add(mx_noise_float(p.mul(26)).mul(0.00003)))
  }
}
