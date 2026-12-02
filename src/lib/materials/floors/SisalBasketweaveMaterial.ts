import {color, float, mix, mx_noise_float, vec2} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, visibleDetail} from '../filters.ts'
import {floorPlane, floorRandom, isotropicFootprint} from './layout.ts'

/** Pitch of the heavy floor yarns, in meters. Two yarns pass over two and then under two. */
const pitch = 0.0062

/** Wall-to-wall sisal with golden warp, olive weft and the small shade variations of undyed plant fiber. */
export default class SisalBasketweaveMaterial extends MeshStandardNodeMaterial {
  constructor(origin: readonly [number, number]) {
    super({
      name: 'Sisal basketweave',
      color: 0xFF_FF_FF,
      roughness: 0.9,
      envMapIntensity: 0,
    })
    const {point} = floorPlane(origin)
    const footprint = isotropicFootprint(point)
    const waviness = vec2(mx_noise_float(point.mul(16)), mx_noise_float(point.mul(17).add(11))).mul(0.21)
    const threads = point.div(pitch).add(waviness).toVar('sisalThreads')
    const strand = threads.floor().toVar('sisalStrand')
    const across = threads.fract().sub(0.5).toVar('sisalAcross')
    const groupPhase = strand.mul(0.5).floor().mul(0.5).fract().mul(4)
    // At the raised crossing of one pair, the other pair dips under it. The same yarn continues across every crossing.
    const lift = threads.yx.sub(groupPhase).sub(vec2(1, 3)).mul(Math.PI / 2).cos().mul(0.5).add(0.5)
    const crown = across.mul(across).mul(-4.42).add(1).max(0)
    const woven = visibleDetail(footprint, pitch * 4)
    const strandDetail = visibleDetail(footprint, pitch * 1.6)
    const twistDetail = visibleDetail(footprint, 0.006)
    const fineDetail = visibleDetail(footprint, 0.0018)
    const warpTone = floorRandom(vec2(strand.x, 0), 92_573)
    const weftTone = floorRandom(vec2(0, strand.y), 73_081)
    const nub = mx_noise_float(point.mul(64)).mul(strandDetail).toVar('sisalNub')
    // A helical crease wraps around the crown of each yarn. Its phase stays with the yarn across the crossings.
    const twist = point.yx.mul(142).add(across.mul(1.3)).add(vec2(warpTone, weftTone)).add(nub.mul(0.19)).toVar('sisalTwist')
    const creases = twist.mul(2 * Math.PI).sin().mul(0.5).add(0.5).pow(4).mul(twistDetail).toVar('sisalCreases')
    const height = crown.mul(lift.mul(0.00113).add(0.0002).sub(creases.mul(0.00016))).toVar('sisalHeight')
    const warpOnTop = height.x.sub(height.y).smoothstep(-0.00016, 0.00016).toVar('sisalWarpOnTop')
    const warp = mix(color(0x9F_7E_49), color(0xC9_B4_85), warpTone)
    const weft = mix(color(0x85_78_55), color(0xB7_A6_7A), weftTone)
    const fibers = mix(mx_noise_float(vec2(point.x.mul(62), twist.y.mul(13))), mx_noise_float(vec2(point.y.mul(62), twist.x.mul(13))), warpOnTop).mul(fineDetail).toVar('sisalFibers')
    // Slight streaks from different batches of fiber remain visible after the individual yarns filter out.
    const skeins = mx_noise_float(point.mul(vec2(7, 0.31))).mul(0.11).add(mx_noise_float(point.mul(vec2(0.27, 5.2))).mul(0.085))
    const variation = mx_noise_float(point.mul(1.07)).mul(0.15).add(skeins).add(1)
    const crease = mix(creases.y, creases.x, warpOnTop)
    const yarn = mix(weft, warp, warpOnTop).mul(nub.mul(0.21).add(fibers.mul(0.32)).sub(crease.mul(0.15)).add(1))
    const top = height.x.max(height.y)
    // Tucked strands and the tiny holes where four yarns touch stay dark independently of the lamp direction.
    const occlusion = top.smoothstep(0.00005, 0.00073)
    this.colorNode = mix(color(0xAA_95_69), mix(color(0x45_35_23), yarn, occlusion.mul(0.86).add(0.14)), woven).mul(variation)
    this.roughnessNode = float(0.9).add(nub.mul(0.078)).add(fibers.mul(0.045)).add(crease.mul(0.044))
    this.normalNode = heightNormal(top.mul(strandDetail).add(fibers.mul(0.000049)))
  }
}
