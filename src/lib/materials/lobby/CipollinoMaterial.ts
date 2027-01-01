import type {StonePart} from './ashlar.ts'
import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {color, float, mix, positionWorld, roughness, vec2, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import MaterialOutputsNode from '#src/lib/rendering/MaterialOutputsNode.ts'

import {bandBy} from '../walls/localWallPlane.ts'
import {ashlar} from './ashlar.ts'
import grain from './grain.ts'
import setting, {lintel, sill} from './setting.ts'
import veins from './veins.ts'

/** how wide and how high a slab is, in meters */
const size = [1.6, lintel - sill] as const
/** Two neighboring slabs are opened like a book: cut from one piece, one the mirror image of the other. */
function bookmatched(plane: Node<'vec2'>) {
  const slab = vec2(...size)
  const grid = plane.sub(vec2(0, sill)).div(slab)
  const pair = grid.x.mul(0.5).add(0.5)
  const leaf = pair.fract().sub(0.5)
  return {
    /** −1 on the left slab of a pair, 1 on its right one */
    side: leaf.sign(),
    bond: {
      block: vec2(pair.floor(), grid.y.floor()),
      local: grid.fract().mul(slab),
      size: slab,
      // The saw kerf and the final polishing take a few millimeters off each face, so the finest veins don’t quite coincide.
      section: vec3(leaf.abs().mul(2 * size[0]), plane.y, leaf.sign().mul(0.006)),
    },
  }
}

/** Bookmatched cipollino panels in a setting of verde antico with twin brass fillets: inclined sheets of green mica folded in pale marble, and white spar where water found a fissure, which returns as a hairline even on the deep green skirting and door cases. */
export default class CipollinoMaterial extends MeshStandardNodeMaterial {
  constructor(part: StonePart) {
    super({name: 'Cipollino'})
    let side: Node<'float'> = float(1)
    const slab = ashlar(part, plane => {
      const pair = bookmatched(plane)
      side = pair.side
      return pair.bond
    }, {
      gap: 0.004,
      bevel: 0.0035,
      depth: 0.0007,
    })
    const {detail, normal, pick, pixel, point, seam, shoulder, wall} = slab
    const {dust, grit, sand} = grain(wall)
    const inBlock = (v: Node<'vec2'>) => vec3(v.x.mul(side), v.y, 0)
    const {chalk, fissure, lode, strength, threads, tone} = veins({
      point,
      dx: (part === 'trim' ? positionWorld.dFdx() : inBlock(wall.dFdx())).toVar(),
      dy: (part === 'trim' ? positionWorld.dFdy() : inBlock(wall.dFdy())).toVar(),
      // Every pair lies at a pitch of its own.
      rake: pick(6).mul(0.716).add(0.44).mul(pick(3).sub(0.34).sign()),
    }, {
      grit,
      pixel,
      sand,
    })
    const mica = lode.smoothstep(0.01, 0.59)
    const ink = bandBy(lode.sub(0.45), 0.036, lode.fwidth().max(0.064)).mul(detail(0.021))
    const tint = pick(4).mul(0.3).add(tone).add(0.34).clamp()
    const mist = color(hsl.integer(108, 13, 86))
    const jade = color(hsl.integer(172, 29, 66))
    const reed = color(hsl.integer(168, 30, 50))
    const field = mix(mix(mist, jade, tint), reed, mica.mul(0.36).add(ink.mul(0.2)))
    const dark = mix(color(hsl.integer(169, 31, 35)), color(hsl.integer(163, 24, 53)), tint.mul(0.74)).mul(mica.mul(-0.49).add(1))
    const thread = bandBy(fissure, 0.0022, pixel.mul(1.6).max(0.0009)).mul(detail(0.026))
    const halo = fissure.smoothstep(0, 0.05).oneMinus().mul(strength).toVar()
    const salt = halo.mul(0.31).add(thread.mul(strength).mul(0.62)).add(threads.mul(0.37)).min(1)
    const {inlay, surround} = setting(part)
    let stone = mix(field, dark, surround)
    stone = mix(stone.mul(chalk.add(1)), color(hsl.integer(100, 11, 92)), salt.mul(surround.mul(-0.56).add(1)))
    stone = stone.mul(dust.add(1).sub(seam.mul(0.49)).sub(shoulder.mul(0.36)))
    // The brass wires sit in dark chases and catch the light along their polished edges.
    const brass = inlay()
    stone = stone.mul(inlay(0.002).sub(brass).mul(-0.48).add(1))
    const metal = color(0xF5_CE_75).mul(dust.mul(1.1).add(inlay(-0.0016).oneMinus().mul(0.14)).add(1))
    this.colorNode = mix(stone, metal, brass)
    this.roughnessNode = float(0.42).add(chalk.mul(0.35)).add(dust).add(seam.mul(0.33)).sub(surround.mul(0.09)).sub(brass.mul(0.035)).clamp(0.23, 0.85)
    this.metalnessNode = brass.mul(0.54)
    this.normalNode = normal(dust.mul(0.000075).add(halo.mul(0.00008)))
    // No sharp screen-space reflections of the frames in a fillet a few pixels wide.
    this.mrtNode = new MaterialOutputsNode({metalrough: vec2(0, roughness)})
  }
}
