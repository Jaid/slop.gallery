import type {StonePart} from './ashlar.ts'
import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {cameraPosition, color, float, mix, normalWorldGeometry, positionWorld, vec2} from 'three/tsl'

import {insideBy} from '../filters.ts'
import {bandBy} from '../walls/localWallPlane.ts'
import {wallPlane} from '../walls/wallPlane.ts'
import {ashlar} from './ashlar.ts'
import LobbyWallMaterial from './base/LobbyWallMaterial.ts'
import bookmatched from './bookmatched.ts'
import cipollino from './cipollino.ts'
import grain from './grain.ts'
import {setting} from './order.ts'

type Float = Node<'float'>

/** how deep below the polish the white spar lies, in meters, and how much of a glance survives the refraction into the stone */
const [sparDepth, refraction] = [0.006, 0.66]

/**
 * The Lobby’s cipollino remastered: the same slabs in the same setting, of a stone that shows why it is called the little onion. Long skins of mica run through every fold, white spar lies a few millimeters under a better polish, and the brass is drawn half round.
 */
export default class OnionskinCipollinoMaterial extends LobbyWallMaterial {
  constructor(part: StonePart) {
    super('Onionskin cipollino')
    // A better polish mirrors more of the room.
    this.envMapIntensity = 1.7
    const leaves = bookmatched(part)
    const slab = ashlar(part, leaves.bond, {
      gap: 0.0026,
      bevel: 0.006,
      depth: 0.0016,
    })
    const {detail, normal, pick, pixel, seam, shoulder} = slab
    const {dust, grit, sand} = grain(slab.wall)
    const cut = leaves.cut(slab)
    const {chalk, fissure, lode, skins: sheets, strength, threads, tone} = cipollino(cut, {
      grit,
      pixel,
      sand,
    })
    // A skin lies where its value passes zero. It swells and pinches, comes and goes, and melts into the tone of the stone once it is too thin to see.
    const skin = (sheet: Float, width: number, presence: Float, shown: number) => {
      return insideBy(sheet.abs().sub(width), sheet.fwidth().max(0.06)).mul(presence.clamp()).mul(detail(shown))
    }
    const skins = skin(sheets.x, 0.035, chalk.mul(3.4).add(0.52), 0.045).mul(0.7).add(skin(sheets.y, 0.05, chalk.mul(-3).add(0.4), 0.024).mul(0.45)).min(1).toVar()
    const bed = sheets.x.mul(0.4).add(sheets.y.mul(0.24))
    const mica = lode.add(bed.mul(0.16)).smoothstep(-0.02, 0.58).toVar()
    const rind = bandBy(lode.sub(0.42), 0.03, lode.fwidth().max(0.05)).mul(detail(0.021))
    // What lies deeper moves against the surface as one walks by.
    const {right, up} = wallPlane()
    const glance = positionWorld.sub(cameraPosition).normalize()
    const shift = vec2(glance.dot(right), glance.dot(up)).div(glance.dot(normalWorldGeometry).abs().max(0.35)).mul(sparDepth * refraction)
    const deep = fissure(cut.inBlock(shift)).toVar()
    const glow = deep.smoothstep(0, 0.04).oneMinus().mul(strength)
    const vein = insideBy(deep.sub(strength.mul(0.0028)), pixel.mul(1.3).max(0.0026)).mul(strength).mul(detail(0.036))
    const path = fissure().toVar()
    const thread = insideBy(path.sub(strength.mul(0.0012)), pixel.mul(1.3).max(0.0007)).mul(strength).mul(detail(0.022))
    const spar = glow.mul(0.27).add(vein.mul(0.28)).add(thread.mul(0.42)).add(threads.mul(0.25)).min(1)
    const tint = pick(4).mul(0.32).add(tone.mul(1.2)).add(0.32).clamp()
    const ivory = color(hsl.integer(106, 19, 89))
    const celadon = color(hsl.integer(169, 32, 69))
    const reed = color(hsl.integer(166, 36, 47))
    const moss = color(hsl.integer(164, 42, 31))
    let field = mix(mix(ivory, celadon, tint), reed, mica.mul(0.5).add(rind.mul(0.18)))
    field = mix(field, moss, skins.mul(mica.mul(0.36).add(0.14)))
    let dark = mix(color(hsl.integer(167, 40, 33)), color(hsl.integer(163, 30, 53)), tint.mul(0.74))
    dark = mix(dark, color(hsl.integer(170, 40, 17)), mica.mul(0.55).add(skins.mul(0.18)).min(1))
    const {inlay, surround, wireSlope} = setting(part)
    let face = mix(field, dark, surround)
    face = mix(face.mul(chalk.add(1)), color(hsl.integer(104, 15, 94)), spar.mul(surround.mul(-0.5).add(1)))
    face = face.mul(dust.mul(1.1).add(1).sub(seam.mul(0.6)).sub(shoulder.mul(0.18)))
    const brass = inlay()
    face = face.mul(inlay(0.0022).sub(brass).mul(-0.66).add(1))
    const metal = color(0xFF_D9_83).mul(dust.mul(1.3).add(1))
    this.colorNode = mix(face, metal, brass)
    // Mica takes less of a polish than the calcite around it.
    this.roughnessNode = mix(float(0.23).add(mica.mul(0.15)).add(skins.mul(0.08)).add(dust.mul(0.6)).add(seam.mul(0.4)), float(0.29).add(sand.a.mul(0.12)), brass).clamp(0.16, 0.85)
    this.metalnessNode = brass.mul(0.5)
    this.normalNode = normal(dust.mul(0.00006).add(path.smoothstep(0, 0.05).oneMinus().mul(strength).mul(0.00006)).sub(skins.mul(0.00004)), wireSlope(0.85))
  }
}
