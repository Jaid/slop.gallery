import {atan, color, float, mix, texture, vec2} from 'three/tsl'
import {MirroredRepeatWrapping} from 'three/webgpu'

import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'

import {heightNormal, insideBy, visibleDetail} from '../filters.ts'
import pixelField from '../pixelFields/index.ts'
import {repeat} from '../sdf.ts'
import {bandBy} from '../walls/localWallPlane.ts'
import {size} from './aviary.ts'
import grain from './grain.ts'
import WallFinish from './WallFinish.ts'
import wallLayout from './wallLayout.ts'

/** Bookmatched marquetry above the bookmatched walnut. The paired birds frame quiet spaces for the paintings. The brass stringing and lattice continue over the doors. */
export default class AviaryMaterial extends WallFinish {
  constructor() {
    super({
      name: 'The aviary',
      envMapIntensity: 0.45,
    })
    const {arch, casing, edge, height, p, panels, pixel, shade, up} = wallLayout()
    const map = pixelField('aviary', {
      ...size,
      color: true,
      anisotropy: graphicsProfile.surfaceAnisotropy,
      blank: [18, 57, 70, 0],
    })
    map.wrapS = MirroredRepeatWrapping
    const {x} = panels
    const near = panels.width.mul(panels.pairs).sub(x.abs())
    const cover = near.smoothstep(0, 0.13).mul(edge.smoothstep(0.057, 0.073))
    const paper = texture(map, vec2(x.div(panels.width).add(panels.pairs), up.div(height)))
    const wood = mix(color(0x12_39_46), paper.rgb, cover)
    // Adjacent cuts turn the figure of the wood. Lay the blue slips across the grain of the green.
    const read = grain(p)
    const curl = read(0.74, 0.35)
    const along = read(7.7, 0.21)
    const across = read(0.31, 6.56)
    const cross = wood.b.sub(wood.g).smoothstep(0.023, 0.093)
    const fibers = mix(along.b, across.b, cross).add(curl.b.mul(0.48))
    const rings = p.mul(346).add(fibers.mul(12)).sin()
    const wave = mix(rings.x, rings.y, cross).mul(visibleDetail(pixel, 0.013))
    const veneer = wood.mul(fibers.mul(1.09).add(wave.mul(0.068)).add(1))
    // A diamond lattice with little pins at the crossings, most visible on the narrow piers and around the openings.
    const diagonal = repeat(p.x.add(p.y), 0.36).abs().min(repeat(p.x.sub(p.y), 0.36).abs())
    const lattice = bandBy(diagonal, 0.0016, pixel).mul(0.17)
    const dot = vec2(repeat(p.x, 0.36), repeat(p.y, 0.36)).length()
    const pins = insideBy(dot.sub(0.0065), pixel).mul(visibleDetail(pixel, 0.044))
    const background = wood.sub(color(0x12_39_46).rgb).length().smoothstep(0, 0.022).oneMinus().mul(edge.smoothstep(0.06, 0.08))
    const border = bandBy(edge.sub(0.02), 0.007, pixel).max(bandBy(edge.sub(0.052), 0.0025, pixel))
    // Fan the eyes of the train out in a sunburst over the arch. The quills grow shorter toward the springing line, clear of the piers.
    const dx = p.x.sub(arch.x)
    const dy = p.y.sub(arch.y)
    const angle = atan(dx, dy.max(0.001))
    const count = arch.z.mul(7.5).round()
    const step = angle.mul(count).mul(2 / Math.PI)
    const sector = step.round()
    const acrossFan = step.sub(sector).mul(0.21)
    const length = angle.cos().pow2().mul(0.42).add(0.21)
    const reach = casing.div(length)
    const tip = vec2(acrossFan, reach.sub(0.63).max(0).mul(0.25)).length()
    const fan = tip.sub(reach.smoothstep(0.08, 0.71).mul(0.074).add(0.005))
    const iris = vec2(acrossFan, reach.sub(0.655).mul(0.21)).length()
    const halo = bandBy(fan, 0.005, pixel).max(bandBy(iris.sub(0.045), 0.005, pixel))
    // Leave out the last sector on either side and the whole fan on the vestibule piers, where the crown meets the cornice.
    const rays = float(sector.abs().lessThan(count).and(panels.pairs.greaterThan(0))).mul(edge.smoothstep(0.06, 0.11)).mul(visibleDetail(pixel, 0.146))
    const feather = insideBy(fan, pixel).mul(rays)
    const eye = mix(color(0x35_80_74), color(0x17_28_52), insideBy(iris.sub(0.045), pixel))
    const feathers = mix(veneer, eye, feather)
    const brass = halo.mul(rays).max(border).max(lattice.max(pins).mul(background).mul(feather.oneMinus()))
    const metal = brass.max(paper.a.mul(cover))
    const lacquer = mix(feathers, color(0xBB_89_44), brass)
    this.colorNode = lacquer.mul(shade).mul(0.85)
    this.metalnessNode = metal.mul(0.51)
    this.roughnessNode = float(0.605).add(fibers.mul(0.21)).sub(metal.mul(0.133))
    this.normalNode = heightNormal(metal.mul(0.00052).add(fibers.mul(0.00026)).mul(visibleDetail(pixel, 0.018)))
  }
}
