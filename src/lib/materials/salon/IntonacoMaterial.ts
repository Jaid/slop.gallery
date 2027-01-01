import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {color, float, mix, modelPosition, normalLocal, positionLocal, texture, vec2, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {baseboardCapHeight, corniceBands, defaultBaseboardHeight, wallFace} from '#src/lib/gallery/architectureDimensions.ts'
import {pompeianFresco} from '#src/lib/gallery/fresco.ts'
import {insideBy, slopeNormal, visibleDetail} from '#src/lib/materials/filters.ts'
import pixelField from '#src/lib/materials/pixelFields/index.ts'
import {bandBy} from '#src/lib/materials/walls/localWallPlane.ts'
import {daylight} from '#src/lib/rendering/daylight.ts'
import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'
import walls from '#src/rooms/salon/walls.ts'

import {size as brushSize} from './brushwork.ts'
import {lime} from './lime.ts'
import {size as palmetteSize, root} from './palmette.ts'
import wallLayout from './wallLayout.ts'

type Point = Node<'vec2'>
type Texel = Node<'vec4'>

/** the underside of the baseboard’s cap, and how far the foot of the cornice’s larger band lies under the wall’s top */
const cap = defaultBaseboardHeight - baseboardCapHeight
const headDrop = corniceBands[1].drop + corniceBands[1].height / 2
/** where else on its swatch the broad brush takes turns with itself, as a share of it */
const elsewhere = vec2(0.43, 0.71)
/** The broad and the fine coat of the brush, which cross each other. Both are bent by the ground they lie on, so their edges break up against its tooth. */
function brushwork(q: Point, ground: Texel, mottling: Texel) {
  const swatch = pixelField('brushwork', {
    width: brushSize,
    height: brushSize,
    blank: [128, 128, 128, 128],
    anisotropy: graphicsProfile.surfaceAnisotropy,
  })
  const pull = vec2(ground.b, mottling.b).mul(vec2(0.11, 0.037))
  // The swatch is only 4.5 m wide, so two places on it take turns in patches, whose own repeat never lines up with it.
  const at = q.add(pull).mul(0.223)
  const broad = mix(texture(swatch, at), texture(swatch, at.add(elsewhere)), ground.b.smoothstep(-0.07, 0.07)).sub(0.5)
  const skim = texture(swatch, vec2(q.y, q.x.negate()).sub(pull).mul(0.531)).sub(0.5)
  return {
    strokes: broad.r.add(skim.r.mul(0.7)),
    polish: broad.g.add(skim.g.mul(0.71)),
    slope: broad.ba.mul(0.11).add(vec2(skim.a.negate(), skim.b).mul(0.1)),
  }
}

/**
 * The Salon’s burnished red intonaco in the Pompeian scheme of {@link pompeianFresco}: the wide brush, the hand that lined the panels in ochre and the last polishing of the plaster all show through a little. The ivory stucco of the baseboards, the casings and the cornices is the same material.
 *
 * Every wall hands in where its bands stand, so all of them share one shader.
 */
export default class IntonacoMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({
      name: 'Salon intonaco',
      envMapIntensity: 0.53,
    })
    const wall = wallLayout()
    const {p, corner, height, trim} = wall
    const head = height.sub(headDrop)
    // how high up the wall the point lies, as on one as high as the ground floor’s
    const level = p.y.mul(walls.north.height).div(height)
    const q = p.add(positionLocal.z.sub(wallFace).mul(vec2(0.82, 0.51))).add(modelPosition.xz.mul(vec2(1.63, 2.19))).add(modelPosition.y.mul(vec2(0.37, 0.53)))
    const grit = lime()
    const read = (scale: number) => texture(grit, q.mul(scale)).sub(128 / 255)
    const ground = read(0.103)
    const mottling = read(0.416)
    const sand = read(1.67)
    const pores = read(5.47)
    const {polish, slope, strokes} = brushwork(q, ground, mottling)
    const grain = sand.a.mul(0.21).add(pores.a.mul(0.28)).add(sand.b.mul(0.19)).add(pores.b.mul(0.21))
    const flecks = pores.a.add(sand.a.mul(0.63))
    const pits = flecks.smoothstep(-0.57, -0.37).oneMinus()
    const chalk = flecks.smoothstep(0.35, 0.6)
    const wash = ground.b.mul(0.46).add(mottling.b.mul(0.39)).add(strokes.mul(0.66))
    const pigment = mix(color(hsl.integer(30, 82, 31)), color(hsl.integer(32, 79, 43)), wash.add(0.52).clamp())
    const red = pigment.mul(grain.add(1).add(polish.mul(0.11)))
    const {black, edge, ochre, pressure, rim} = this.lines(wall, {
      ground,
      mottling,
      sand,
      pores,
    })
    // The black lies over a red bole, which leaves a warm lip where the bristles turned and shows through the last dry pass.
    const ink = mix(color(hsl.integer(30, 10, 14)), color(hsl.integer(33, 14, 23)), wash.add(polish.mul(0.51)).add(0.43).clamp())
    const soot = ink.mul(strokes.mul(0.37).add(grain).add(1))
    const undercoat = mix(mix(red, soot, black), color(hsl.integer(49, 68, 51)).mul(grain.add(1)), edge.mul(0.53))
    const yellow = mix(color(hsl.integer(70, 71, 61)), color(hsl.integer(83, 77, 76)), pressure)
    const lining = yellow.mul(grain.add(1).add(strokes.mul(0.19)))
    const fresco = mix(undercoat, lining, ochre.mul(pressure.mul(0.28).add(0.72))).add(vec3(0.19, 0.135, 0.048).mul(rim))
    const painted = mix(fresco.mul(pits.mul(-0.48).add(1)), color(hsl.integer(54, 53, 65)), chalk.mul(0.21))
    // Quieter, finer lime on the moldings, with a shadow line and a round bead under the baseboard’s cap and across the cornice’s larger band.
    const d = mix(p.y.sub(cap - 0.045), p.y.sub(head).sub(0.042), p.y.step(head))
    const front = normalLocal.z.smoothstep(0.94, 1)
    const bead = bandBy(d, 0.015, wall.pixel.y).mul(front)
    const line = bandBy(d.add(0.022), 0.003, wall.pixel.y).mul(front)
    const shade = p.y.smoothstep(0, 0.12).mul(0.24).add(0.76).add(bead.mul(0.15)).sub(line.mul(0.39))
    const stucco = color(hsl.integer(86, 30, 86)).mul(shade.add(grain.mul(0.29)).add(wash.mul(0.15)))
    this.colorNode = mix(painted, stucco, trim)
    const relief = d.mul(-31).mul(bead).mul(visibleDetail(wall.pixel.y, 0.065))
    const tooth = sand.rg.mul(0.127).add(pores.rg.mul(0.16)).add(slope)
    this.normalNode = slopeNormal(mix(tooth, tooth.mul(0.47).add(vec2(0, relief)), trim))
    const matte = float(0.46).sub(polish.mul(0.32)).add(pits.mul(0.23)).add(black.mul(0.06)).add(ochre.mul(0.13)).clamp(0.33, 0.79)
    this.roughnessNode = mix(matte, float(0.61), trim)
    // What the cream ceiling and the terrazzo throw back onto the walls, by moonlight too, less of it under the cornice and in the corners.
    const reach = corner.smoothstep(0, 3.4).mul(0.25).add(0.75).mul(level.smoothstep(0.8, 3.7).mul(0.31).add(0.83)).mul(level.smoothstep(4.35, 5.04).mul(-0.54).add(1))
    this.emissiveNode = painted.mul(trim.oneMinus()).mul(daylight.sqrt().sqrt()).mul(reach).mul(ochre.mul(-0.023).add(0.105))
  }

  /** What the hand drew: the ochre lines, whose path, width and load each vary on their own, with their palmettes, and the black they stand on. */
  private lines({p, pixel, panel}: ReturnType<typeof wallLayout>, {ground, mottling, pores, sand}: Record<'ground' | 'mottling' | 'pores' | 'sand', Texel>) {
    const {stalk, frameLine} = pompeianFresco
    const drift = vec2(ground.b, mottling.b).mul(0.009).add(vec2(mottling.b, sand.b).mul(0.004)).add(pores.ba.mul(0.0019))
    const {x, y} = p.add(drift)
    const pressure = sand.b.add(mottling.b).add(pores.a.mul(0.73)).smoothstep(-0.4, 0.32)
    const load = pressure.mul(0.42).add(0.91)
    const {stalk: distance, frame, field, foot, top, face, dark: black, border, cap: inset, side, end} = panel(x, y, load.mul(frameLine / 2))
    const edge = bandBy(border.add(0.012), 0.0034, pixel.x).mul(field).max(bandBy(top.add(0.011), 0.0034, pixel.y)).mul(face)
    const line = bandBy(distance, load.mul(stalk / 2), pixel.x).mul(insideBy(float(0.174).sub(inset), pixel.y))
    const tip = pixelField('palmette', {
      width: palmetteSize,
      height: palmetteSize,
      blank: [0, 0, 0, 255],
    })
    const stamp = (at: Point) => {
      const uv = at.div(0.206).add(vec2(0.5, root / palmetteSize))
      const visible = uv.sub(0.5).abs()
      return texture(tip, uv.clamp(0, 1)).r.mul(visible.x.max(visible.y).smoothstep(0.41, 0.5).oneMinus())
    }
    // Along the diagonal in the corners of a frame, and at the head and the foot of each stalk down the middle of its band.
    const fan = stamp(vec2(side.sub(end), side.add(end)).mul(Math.SQRT1_2))
    const crown = stamp(vec2(distance, inset.negate().add(0.174)))
    const sprig = fan.max(crown).mul(visibleDetail(pixel.x.max(pixel.y), 0.152))
    const rule = foot.max(bandBy(top.add(0.03), load.mul(0.0044), pixel.y))
    const lip = bandBy(side.add(0.0041), 0.00155, pixel.x).mul(insideBy(end, pixel.y)).max(bandBy(end.add(0.0041), 0.00155, pixel.y).mul(insideBy(side, pixel.x)))
    return {
      black,
      /** the red bole showing along the black’s edges */
      edge,
      ochre: frame.max(line).max(rule).max(sprig).mul(face),
      /** how much paint the brush left, 0–1 */
      pressure,
      /** the pale lip of paint pushed up along the inside of each frame */
      rim: lip.mul(face).mul(pressure),
    }
  }
}
