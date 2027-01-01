import {cameraPosition, color, float, mix, modelPosition, modelWorldMatrixInverse, positionLocal, texture, time, vec2, vec3, vec4} from 'three/tsl'
import {ClampToEdgeWrapping, MeshPhysicalNodeMaterial} from 'three/webgpu'

import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'

import {heightNormal} from '../filters.ts'
import pixelField from '../pixelFields/index.ts'
import {bandBy} from '../walls/localWallPlane.ts'
import grain from './grain.ts'
import {size} from './medusae.ts'
import wallLayout from './wallLayout.ts'

/** An observation window in the midnight zone. The world still sees a flat, opaque, hangable wall. Behind the glass, the viewer sees three depths through refracted sight lines. */
export default class Pelagic extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      name: 'Pelagic',
      envMapIntensity: 0.12,
      specularIntensity: 0.14,
    })
    const {edge, halfWidth, height, p, panels, pixel, up} = wallLayout()
    const shoals = pixelField('medusae', {
      ...size,
      anisotropy: graphicsProfile.surfaceAnisotropy,
      blank: [0, 0, 0, 0],
      wrapT: ClampToEdgeWrapping,
    })
    const eye = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz
    const dir = positionLocal.sub(eye).normalize().xy
    // Snell’s law, expressed as lateral travel per meter of depth. Bounded even at grazing incidence.
    const ray = dir.div(float(1.333 ** 2).sub(dir.dot(dir)).sqrt())
    const level = up.div(height)
    // Place the widest gap in the foreground school on the hanging run, not the wall’s center behind the doorway.
    const x = panels.x.div(height)
    const at = (depth: number) => vec2(x, level.sub(0.5)).add(ray.mul(depth)).mul(vec2(0.52, 0.78)).add(vec2(0.96, 0.5))
    const far = at(0.24)
    const near = at(0.094)
    const tide = time.mul(0.43)
    const current = tide.add(near.x.mul(16)).add(modelPosition.z)
    const sway = current.add(near.y.mul(19)).sin().mul(near.y.oneMinus().mul(0.016))
    const pulse = current.mul(1.84).sin().mul(0.011)
    const drift = vec2(tide.sin().mul(0.018).add(sway), current.cos().mul(0.036).add(pulse))
    const bell = texture(shoals, near.add(drift)).r
    const school = texture(shoals, far.add(vec2(time.mul(0.008), tide.sin().mul(0.04)))).g
    const distant = texture(shoals, vec2(far.x.mul(-1.61), far.y).add(vec2(time.mul(-0.006), -0.07))).g
    const fan = texture(shoals, vec2(at(0.026).x.add(sway.mul(0.42)), level.mul(0.84).add(0.042))).b
    const plankton = texture(shoals, near.mul(0.56).add(vec2(sway, tide.sin().mul(0.072)))).a
    // Slow shafts of sunlight scattered in the water, dissolving into blue-black at depth.
    const water = far.x.add(far.y.mul(0.16))
    const waves = grain(vec2(water, time.mul(0.008)))
    const streak = waves(1.7, 0.29).b.add(waves(0.63, 0.75).a.mul(0.58))
    const light = streak.add(0.54).clamp().pow2().mul(level.clamp().pow2())
    const scattering = mix(color(0x05_17_39), color(0x00_80_99), light).add(color(0x08_37_6A).mul(level.clamp()))
    const deep = scattering.add(vec3(0.065, 0.42, 0.56).mul(school.add(distant.mul(0.21))).mul(bell.smoothstep(0, 0.24).oneMinus()))
    const hue = near.x.mul(9).add(modelPosition.x).add(tide.mul(0.27)).sin().mul(0.5).add(0.5)
    const glow = mix(vec3(0.13, 0.52, 1), vec3(1, 0.16, 0.36), hue).add(bell.pow2().mul(0.69))
    const life = deep.add(glow.mul(bell)).mul(fan.mul(-0.92).add(1)).add(vec3(0.38, 0.69, 0.72).mul(plankton))
    // Beveled, smoke-tinted panes held in a bronze gasket. The mullions and reflection stay put as the animals shift behind them.
    const pitch = halfWidth.div(halfWidth.div(1.48).round())
    const seam = p.x.sub(p.x.div(pitch).round().mul(pitch))
    const strip = bandBy(seam, 0.003, pixel)
    const rim = bandBy(edge.sub(0.024), 0.007, pixel)
    const glass = edge.smoothstep(0.03, 0.069).mul(strip.mul(-0.18).add(1))
    this.colorNode = mix(color(0x03_09_12), color(0x8B_59_2E), rim)
    this.roughnessNode = glass.mul(-0.26).add(0.73)
    this.normalNode = heightNormal(strip.mul(-0.00052).add(rim.mul(0.003)))
    this.emissiveNode = life.mul(glass).mul(edge.smoothstep(0.045, 0.43).mul(0.59).add(0.41)).mul(0.63)
  }
}
