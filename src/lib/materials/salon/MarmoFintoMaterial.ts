import {attribute, color, float, mix, normalWorldGeometry, positionWorld, select, texture, vec2, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {salonWainscot} from '#src/lib/gallery/salon.ts'
import {heightNormal, visibleDetail, worldNormalToView} from '#src/lib/materials/filters.ts'
import {bandBy} from '#src/lib/materials/walls/localWallPlane.ts'
import {daylight} from '#src/lib/rendering/daylight.ts'
import {isHeavy} from '#src/lib/rendering/graphicsMode.ts'

import {lime} from './lime.ts'

const {bottom, margin, railBottom} = salonWainscot
/** half the height of a tablet */
const halfHeight = (railBottom - bottom) / 2 - margin

/**
 * Marmo finto, marble painted on plaster the way Pompeian painters did their socles: black portoro round raised tablets of giallo antico. A sponge laid the clouds in, a liner follows their edges, and a few veins of pale spar cross the run of the colors.
 *
 * Both stones are one material, which its geometry tells apart by `tablet`: where a point lies from the middle of its tablet in meters, half that tablet’s width, or 0 on the black ground, and where along the room’s walls the stone was cut.
 */
export default class MarmoFintoMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({
      name: 'Marmo finto',
      envMapIntensity: 0.74,
    })
    const local = attribute('tablet', 'vec4')
    const yellow = float(local.z.greaterThan(0))
    const p = vec2(local.w, positionWorld.y)
    const q = p.add(yellow.mul(vec2(5.4, -2.37)))
    const map = lime()
    const sample = (scale: number) => texture(map, q.mul(scale)).sub(128 / 255)
    const cloud = sample(0.35)
    const broken = sample(1.38)
    const dust = sample(3.77)
    const grit = sample(7.43)
    const grain = grit.a.mul(0.23).add(dust.a.mul(0.14)).add(grit.b.mul(0.22))
    const pixel = p.fwidth().max(0.0001)
    const step = pixel.x.max(pixel.y)
    const fold = cloud.b.mul(0.184).add(broken.b.mul(0.054)).add(dust.b.mul(0.017)).add(grit.b.mul(0.005))
    const stratum = q.y.add(q.x.mul(0.45)).add(fold)
    const silk = texture(map, vec2(q.x.mul(0.21), stratum.mul(1.43))).b.sub(0.5)
    const vein = stratum.mul(6.7).sin().mul(1 / 6.7).add(silk.mul(0.017))
    const reach = vein.fwidth().max(step.mul(1.37))
    const load = broken.b.add(dust.b.mul(0.47)).add(cloud.b).smoothstep(-0.3, 0.25)
    const seam = bandBy(vein, 0.002, reach).mul(visibleDetail(step, 0.053))
    const bloom = vein.abs().smoothstep(0, 0.037).oneMinus().mul(load).mul(visibleDetail(step, 0.17))
    const veins = seam.mul(0.55).add(bloom).mul(load.mul(0.47).add(0.51)).clamp()
    const cross = q.y.sub(q.x.mul(0.72)).add(fold.mul(0.86)).sub(silk.mul(0.02)).mul(15).sin().mul(1 / 15)
    const white = bandBy(cross, 0.0013, cross.fwidth().max(step.mul(1.68))).mul(visibleDetail(step, 0.044)).mul(dust.b.add(broken.b).smoothstep(-0.14, 0.42))
    const tone = cloud.b.mul(0.38).add(broken.b.mul(0.63)).add(dust.b.mul(0.47)).add(silk.mul(0.78)).add(0.51).clamp()
    const gold = mix(color(0xAF_63_2B), color(0xE2_BC_73), tone)
    const dark = mix(color(0x15_12_18), color(0x35_2C_29), tone)
    const ink = mix(gold.mul(0.7), color(0x78_2E_17), yellow)
    const stone = mix(mix(dark, gold, yellow), ink, veins)
    const spar = mix(stone, color(0xF9_DD_AB), white.mul(0.72).add(seam.mul(load).mul(0.19)))
    // A fine umber key between the step of each tablet and its bevel, whose upper edge is lighter where the glaze was wiped thin.
    const setback = vec2(local.z, halfHeight).sub(local.xy.abs())
    const edge = setback.x.min(setback.y)
    const key = bandBy(edge.sub(0.008), 0.0027, edge.fwidth()).mul(yellow)
    const bevel = bandBy(edge.sub(0.017), 0.007, edge.fwidth()).mul(yellow)
    const shade = local.y.mul(2.2).add(0.12).mul(bevel)
    const lip = edge.smoothstep(0, 0.012).oneMinus().mul(yellow).mul(visibleDetail(step, 0.073))
    const finish = spar.mul(grain.add(1).add(shade).sub(key.mul(0.53)).sub(lip.mul(0.23)))
    this.colorNode = finish
    this.emissiveNode = finish.mul(daylight.sqrt().sqrt()).mul(0.063)
    this.roughnessNode = float(0.42).sub(tone.mul(0.11)).add(grain.mul(0.37))
    const relief = broken.b.mul(0.000092).add(grit.b.mul(0.000042))
    if (isHeavy) {
      this.normalNode = heightNormal(relief)
      return
    }
    // Without temporal antialiasing, the bevels turn flat as they get down to a few pixels, or their glints would jump from row to row.
    const n = normalWorldGeometry
    const face = select(n.x.abs().greaterThan(n.z.abs()), vec3(n.x.sign(), 0, 0), vec3(0, 0, n.z.sign()))
    const flat = visibleDetail(step, 0.03).oneMinus().mul(float(n.dot(face).greaterThan(0.6)))
    this.normalNode = heightNormal(relief, worldNormalToView(mix(n, face, flat)))
  }
}
