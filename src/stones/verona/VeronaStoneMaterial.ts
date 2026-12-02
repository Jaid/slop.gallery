import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {atan, color, float, max, mix, mx_cell_noise_vec3, mx_fractal_noise_float, mx_noise_float, mx_noise_vec3, positionGeometry, select, vec2, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, insideBy, line, visibleDetail} from '#src/lib/materials/filters.ts'

import {cellRandom, cellSeed, nearestFeature, voronoiCell} from '../lib/cells.ts'
import {randomDirection} from '../lib/crystals.ts'

type Float = Node<'float'>
type Vec3 = Node<'vec3'>

const unit = (node: Float) => node.mul(0.5).add(0.5)
/** the lattice the nodules pack on, one to each cell, in meters before they are flattened into the bedding */
const noduleSpacing = 0.085
/** the lattice the ammonites lie on, one at most to each cell, in meters */
export const ammoniteSpacing = 0.24
/** the radius of the smallest ammonite’s outer whorl and how much larger the largest is, in meters; even the largest, with the margin of 5% it is drawn within, reaches less than half a cell, as far as the search for the nearest one looks */
export const ammoniteRadius = {
  least: 0.045,
  range: 0.055,
}
/** how much each whorl grows over the one inside it in a full turn */
export const ammoniteGrowth = 2.4
/** the half-thickness of an ammonite’s shell at its middle, as a share of the radius of its outer whorl where it is cut */
export const ammoniteThickness = 0.6
/** how many chambers it built to every turn */
const ammoniteChambers = 14
/** how much of the last turn the creature itself lived in, unchambered, which the mud filled */
const ammoniteBodyChamber = 0.35
/** How far `p` lies out from the middle of an ammonite with its outer whorl `radius` round `axis`, measured in the lens its shell would fill if it went on round past its mouth: 1 on its surface, more outside, so the nearest shell is the one `p` lies deepest in, whichever way they lie. */
function ammoniteEnvelope(p: Vec3, axis: Vec3, radius: Float) {
  const height = p.dot(axis)
  const flat = p.sub(axis.mul(height)).length()
  return vec2(flat.div(radius), height.div(radius.mul(ammoniteThickness))).length()
}
/**
 * An ammonite coiled flat round the `axis` through the origin, whose outer whorl reaches `radius`: how far `p` lies inside its shell (negative inside, in meters, roughly), where the walls between its whorls and its chambers fall, how far it lies from the mouth along the coil and whether it lies in the body chamber.
 *
 * Its coil winds out in a logarithmic spiral, `ammoniteGrowth` times as far from the axis with every turn, so its outline steps in where the coil ends at the mouth. The shell is plump, like the phylloceratids common in the stone, and drawn as a lens with the walls of the coil running square through it, so every cut shows the coil: as a spiral where it cuts along it, drawn out into an oval of chambers where it cuts aslant and as rows of walls where it cuts across.
 */
function ammonite(p: Vec3, axis: Vec3, spin: Float, radius: Float) {
  const side = axis.cross(select(axis.y.abs().lessThan(0.9), vec3(0, 1, 0), vec3(1, 0, 0))).normalize()
  const front = axis.cross(side)
  const height = p.dot(axis)
  const flat = vec2(p.dot(side), p.dot(front))
  const distance = flat.length().max(1e-6)
  // The angle along the coil in turns, 0 at the mouth and growing inward, and the place on the coil in whorls, whole at the walls between them.
  const angle = atan(flat.y, flat.x).div(Math.PI * 2).add(spin).fract()
  const logGrowth = Math.log(ammoniteGrowth)
  const coil = distance.div(radius).log().div(-logGrowth).sub(angle).toVar('veronaCoil')
  const outer = radius.mul(angle.mul(-logGrowth).exp())
  // Rounded over in section, so no face meets it in a straight edge.
  const inside = vec2(distance.div(outer), height.div(outer.mul(ammoniteThickness))).length().sub(1).mul(outer.mul(ammoniteThickness))
  // How far along the coil, in turns from the mouth, unbroken across the line the angle wraps at.
  const along = coil.floor().add(angle)
  // The chamber walls curve back toward the outside of the whorl.
  const chamber = along.mul(ammoniteChambers).add(coil.fract().sub(0.5).pow2().mul(2.5))
  // The mouth, where the outer whorl ends and the outline steps in from the whole radius to the next whorl: how far from that step along the coil, in meters, wherever the shell would be if it went on, and far away elsewhere.
  const stepping = distance.greaterThan(radius.div(ammoniteGrowth)).and(ammoniteEnvelope(p, axis, radius).lessThan(1))
  const mouth = select(stepping, angle.min(angle.oneMinus()).mul(distance).mul(Math.PI * 2), float(1))
  return {
    body: select(along.lessThan(ammoniteBodyChamber), float(1), float(0)),
    mouth,
    chamber,
    coil,
    inside,
  }
}

/**
 * Rosso Verona, the ammonitico rosso of the hills round Verona, which the city’s Arena, its San Zeno and the lions guarding the doors of the churches of the Veneto were cut from: a nodular limestone laid down in a Jurassic sea, salmon-pink and red, packed with rounded nodules from pale peach to rust, wrapped in seams of darker red clay that the weight of the beds above squeezed into the zigzags of stylolites.
 *
 * Here and there lies an ammonite, the coiled shell of the creatures the stone is named for, filled with pale calcite and its chambers drawn in dark lines. They were tumbled about before the mud set, so they lie every way, and a face shows one as a spiral where it cuts it along its coil and as a row of shrinking rings where it cuts it across. The nodules are lumpy balls round the seeds of a jittered lattice flattened into the bedding, kept within their cells (`voronoiCell`) so they crowd without merging, and the ammonites lie anywhere, one at most to each cell of a coarser lattice (`nearestFeature`); all of it is mapped in the meters of the geometry, so it runs on round every edge. Honed to a soft sheen.
 */
export default class VeronaStoneMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({
      roughness: 0.3,
      envMapIntensity: 0.8,
    })
    this.name = 'Rosso Verona'
    const p = positionGeometry
    const footprint = max(p.x.fwidth(), max(p.y.fwidth(), p.z.fwidth())).toVar('veronaFootprint')
    const meters = (field: Float) => field.div(field.fwidth().max(1e-7)).mul(footprint)
    // The nodules, flattened into the bedding, rounded and of every size, crowding one another; the clay fills the rest, fraying into them.
    const lattice = p.div(noduleSpacing).mul(vec3(0.85, 1.6, 0.85)).add(mx_noise_vec3(p.mul(4)).mul(0.45)).toVar('veronaLattice')
    const cell = voronoiCell(lattice).toVar('veronaCell')
    const random = cellRandom(cell.xyz).toVar('veronaNodule')
    const reach = lattice.sub(cellSeed(cell.xyz)).length()
    const fray = mx_fractal_noise_float(p.mul(40).add(random.mul(20)), 3, 2, 0.5).mul(0.08).mul(visibleDetail(footprint, 0.003))
    const lump = mx_noise_float(lattice.mul(1.8).add(random.mul(30))).mul(0.12)
    const size = random.z.mul(0.25).add(0.36).add(lump)
    // Into the clay in lattice units, the more where the nodule ends short of its cell or the clay runs between two that touch.
    // In patches the nodules grew together, with hardly any clay between them.
    const confluent = unit(mx_noise_float(p.mul(2.6).add(37))).smoothstep(0.5, 0.8)
    const clay = max(reach.sub(size), float(0.02).sub(cell.w)).add(fray).sub(confluent.mul(0.06)).toVar('veronaClay')
    const seam = clay.smoothstep(-0.04, 0.08).toVar('veronaSeam')
    // Where the beds pressed hardest, the clay is squeezed into the zigzags of stylolites along the nodules’ edges.
    const zigzag = mx_noise_float(p.mul(vec3(180, 40, 180))).abs().mul(0.05).mul(visibleDetail(footprint, 0.004))
    const stylolite = insideBy(clay.abs().sub(0.008).sub(zigzag), footprint.div(noduleSpacing)).mul(unit(mx_noise_float(p.mul(3).add(7))).smoothstep(0.45, 0.7)).mul(visibleDetail(footprint, 0.006))
    // Nodules from pale peach through salmon to coral, the odd one red throughout, mottled within and creamier toward their middles; the clay between them a brick red.
    const peach = mix(color(hsl.integer(50, 45, 76)), color(hsl.integer(36, 58, 60)), random.x.mul(0.6).add(unit(mx_noise_float(p.mul(1.7).add(43))).mul(0.6)).sub(0.1).clamp())
    const mottle = unit(mx_fractal_noise_float(p.mul(22).add(random.mul(40)), 3, 2, 0.5))
    const nodule = mix(peach, color(hsl.integer(30, 60, 48)), random.y.smoothstep(0.8, 1).max(mottle.smoothstep(0.6, 0.85).mul(0.35))).mul(reach.div(size).smoothstep(0.2, 1).mul(-0.1).add(1.04))
    const cloud = unit(mx_fractal_noise_float(p.mul(2.2).add(5), 3, 2, 0.5)).toVar('veronaCloud')
    const matrix = mix(color(hsl.integer(33, 58, 52)), color(hsl.integer(28, 57, 41)), cloud.smoothstep(0.25, 0.75)).toVar('veronaMatrix')
    let stone: Vec3 = mix(nodule, matrix, seam)
    stone = mix(stone, color(hsl.integer(23, 42, 22)), stylolite.mul(0.85))
    // Calcite veins, a few, thin and straight, cutting nodules and matrix alike.
    const vein = line(meters(mx_noise_float(p.mul(vec3(1.1, 0.7, 1.3)).add(29))), 0.0006).mul(unit(mx_noise_float(p.mul(1.6).add(3))).smoothstep(0.55, 0.75))
    stone = mix(stone, color(hsl.integer(68, 18, 85)), vein.mul(0.8))
    // The ammonites, lying every way, each turned its own way round its coil.
    const shellSize = (shellNumbers: Vec3) => shellNumbers.y.mul(ammoniteRadius.range).add(ammoniteRadius.least)
    const shellAxis = (shellCell: Vec3) => randomDirection(cellRandom(shellCell, 11))
    const shell = nearestFeature(p, ammoniteSpacing, 0.7, 9, feature => ammoniteEnvelope(feature.offset, shellAxis(feature.cell), shellSize(feature.random)))
    const shellRandom = cellRandom(shell.cell, 11)
    const coil = ammonite(shell.offset, shellAxis(shell.cell), shell.random.z, shellSize(shell.random))
    const present = select(shell.distance.lessThan(1.05), float(1), float(0))
    const inShell = insideBy(coil.inside, footprint).mul(present).toVar('veronaShell')
    // The shell’s own wall, the walls between the whorls and those between the chambers, but none in the body chamber, all of them in lines that grow as fine as the coil.
    const rim = insideBy(coil.inside.abs().sub(0.0008), footprint).mul(present).max(insideBy(coil.mouth.sub(0.0008), footprint).mul(present))
    const whorlWall = line(meters(coil.coil.mul(Math.PI).sin()), 0.0009)
    const septum = line(meters(coil.chamber.mul(Math.PI).sin()), 0.0005).mul(coil.body.oneMinus())
    const walls = max(rim, max(whorlWall, septum).mul(inShell))
    // The chambers filled with sparry calcite, from cream to honey, each a shade apart; the body chamber with pink lime mud that settled into it.
    const chamberRandom = mx_cell_noise_vec3(vec3(coil.chamber.floor(), shellRandom.xy.mul(311).floor()))
    const spar = mix(color(hsl.integer(70, 30, 86)), color(hsl.integer(62, 44, 72)), chamberRandom.x.mul(0.7).add(shellRandom.z.mul(0.3)))
    const micrite = mix(color(hsl.integer(48, 38, 76)), color(hsl.integer(42, 42, 68)), mottle)
    const fill = mix(spar, micrite, coil.body)
    stone = mix(stone, fill, inShell)
    stone = mix(stone, color(hsl.integer(28, 48, 28)), walls.mul(0.8))
    // Fine fossil debris and the mud itself.
    const grit = mix(float(0.5), unit(mx_noise_float(p.mul(500).add(9))), visibleDetail(footprint, 0.0015))
    this.colorNode = stone.mul(grit.sub(0.5).mul(0.1).add(1))
    this.roughnessNode = float(0.3).add(seam.mul(0.08)).sub(inShell.mul(0.08)).add(cloud.sub(0.5).mul(0.04))
    this.normalNode = heightNormal(seam.mul(-0.00004).sub(stylolite.mul(0.00003)).add(grit.mul(0.00002)).add(mx_noise_float(p.mul(20)).mul(0.00003)))
  }
}
