import {color, float, mix, texture, vec2} from 'three/tsl'

import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'

import {heightNormal, insideBy, slopeNormal, visibleDetail} from '../filters.ts'
import pixelField from '../pixelFields/index.ts'
import {repeat} from '../sdf.ts'
import {bandBy} from '../walls/localWallPlane.ts'
import {size} from './cordoba.ts'
import grain from './grain.ts'
import WallFinish from './WallFinish.ts'
import wallLayout from './wallLayout.ts'

/** Embossed hanging leather, silvered, then varnished in the colors of gold and oxblood. Brass head nails pin down the tooled selvage above the chair rail and under the cornice. */
export default class Cordovan extends WallFinish {
  constructor() {
    super({
      name: 'Córdoba',
      envMapIntensity: 0.53,
    })
    const {edge, halfWidth, height, p, pixel, shade, side, up} = wallLayout()
    const grainAt = grain(p)
    const hide = grainAt(0.354)
    const wear = grainAt(1.43)
    const pores = grainAt(5.36)
    const map = pixelField('cordoba', {
      ...size,
      anisotropy: graphicsProfile.surfaceAnisotropy,
      blank: [128, 128, 100, 0],
    })
    // Two full repeats up the field, just one in the vestibule. The leather shrank a little as it dried over the die.
    const margin = 0.135
    const span = halfWidth.mul(2)
    const along = p.x.div(span).mul(span.div(1.18).round())
    const ranks = height.div(1.68).round()
    const uv = vec2(along.add(0.5), up.sub(margin).div(height.sub(margin * 2)).mul(ranks))
    const drift = hide.ba.mul(0.002).add(wear.ab.mul(0.00047))
    const stamp = texture(map, uv.add(drift)).grad(uv.dFdx(), uv.dFdy())
    const field = insideBy(edge.negate().add(margin), pixel)
    // Gilt fillets return round each casing too. A row of domed nails between a pair of flutes.
    const rule = (at: number, width: number) => bandBy(edge.sub(at), width, pixel)
    const piping = rule(0.021, 0.006).max(rule(0.125, 0.008)).max(rule(0.101, 0.002)).max(rule(0.041, 0.002))
    const pitch = halfWidth.div(halfWidth.div(0.166).round())
    const station = p.x.div(pitch)
    const center = vec2(station.sub(station.round()).mul(pitch), up.min(height.sub(up)).sub(0.071))
    const radius = center.length()
    const stud = insideBy(radius.sub(0.018), pixel).mul(side.smoothstep(0.106, 0.14))
    const dome = radius.smoothstep(0.001, 0.018).oneMinus().mul(stud)
    const notch = bandBy(center.abs().dot(vec2(0.48, 1)).sub(0.033), 0.002, pixel).mul(side.smoothstep(0.1, 0.14))
    const edgeGold = piping.max(stud).max(notch)
    const gilt = mix(edgeGold, stamp.a, field)
    // A small stipple wheel over the unprinted leather. The marks close up to a single tone at walking distance.
    const wheel = p.add(drift)
    const dimple = vec2(repeat(wheel.x.add(wheel.y), 0.014), repeat(wheel.x.sub(wheel.y), 0.014)).length()
    const punched = dimple.smoothstep(0, 0.0037).oneMinus().mul(visibleDetail(pixel, 0.009)).mul(gilt.oneMinus())
    const slope = stamp.rg.mul(255).sub(128).div(127).mul(field).add(wear.rg.mul(0.076)).add(pores.rg.mul(0.36))
    // Light and dark areas pooled under the varnish follow the die, but the grain, pores and wear of the leaf don’t repeat with it.
    const mottling = hide.b.add(wear.b.mul(0.67)).add(pores.b.mul(0.32))
    const stain = mix(float(0.236).add(edgeGold.mul(0.46)), stamp.b, field)
    const leather = mix(color(0x24_04_0A), color(0x8B_11_1F), stain.pow2()).mul(mottling.mul(0.87).add(0.96))
    const rubbed = wear.a.add(pores.a.mul(0.69)).add(hide.b.mul(0.35))
    const patina = stain.add(rubbed.mul(0.49)).add(mottling.mul(0.29)).clamp()
    const metal = mix(color(0x49_24_17), color(0xC2_8E_45), patina.pow2())
    const foil = gilt.mul(rubbed.smoothstep(0.26, 0.53).mul(-0.74).add(1))
    this.colorNode = mix(leather, metal, foil).mul(shade).mul(pores.a.mul(0.39).sub(punched.mul(0.45)).add(1))
    this.metalnessNode = foil.mul(0.52)
    this.roughnessNode = mix(float(0.65), patina.mul(-0.17).add(0.58), foil).add(rubbed.mul(0.16)).add(pixel.smoothstep(0.001, 0.018).mul(0.074))
    const trim = piping.mul(0.0015).add(dome.mul(0.006)).mul(visibleDetail(pixel, 0.041))
    this.normalNode = heightNormal(trim.sub(punched.mul(0.00068)), slopeNormal(slope.mul(visibleDetail(pixel, 0.094))))
  }
}
