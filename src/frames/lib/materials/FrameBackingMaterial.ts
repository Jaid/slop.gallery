import hsl from 'okhsl'
import {color, float, mix, mx_noise_float, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, visibleDetail} from '#src/lib/materials/filters.ts'

import {backSurface, hangingWire} from './frameBacks.ts'
import frameStudio from './frameStudio.ts'

/** An unglazed wood backing board with a wire and two D-rings. Use `withOpening` to lay the fittings out by the size of the work. */
class FrameBackingMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({
      envMap: frameStudio,
      envMapIntensity: 0.65,
    })
    const surface = backSurface()
    const {footprint, point} = surface
    const wire = hangingWire(surface)
    const grain = mx_noise_float(vec3(point.x.mul(4), point.y.mul(92), 9.5)).mul(0.5).add(0.5)
    const figure = mx_noise_float(vec3(point.mul(4), 1.3)).mul(0.5).add(0.5)
    const wood = mix(color(hsl.integer(59, 46, 24)), color(hsl.integer(62, 51, 41)), grain.mul(0.65).add(figure.mul(0.35)))
    this.colorNode = mix(wood, wire.color, wire.cover)
    this.metalnessNode = wire.cover
    this.roughnessNode = mix(float(0.84), float(0.37), wire.cover)
    this.normalNode = heightNormal(grain.mul(visibleDetail(footprint, 0.004)).mul(0.00006).add(wire.height))
  }
}
let backing: FrameBackingMaterial | undefined

/** The backing is common to the three gilded frames and made only when one is worn. */
export default function frameBackingMaterial() {
  return backing ??= new FrameBackingMaterial
}
