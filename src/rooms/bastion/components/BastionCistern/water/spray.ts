import type Water from './Water.ts'
import type {Vector} from './Water.ts'

import {mulberry32} from 'math/random'
import {attribute, cameraViewMatrix, cameraWorldMatrix, float, mix, positionGeometry, time, uv, vec2, vec3, vec4} from 'three/tsl'
import {BufferGeometry, DoubleSide, Float32BufferAttribute, MeshBasicNodeMaterial} from 'three/webgpu'

import {cisternInflow} from '#src/lib/gallery/cistern/cistern.ts'
import {climbDrain} from '#src/lib/gallery/climb.ts'
import moving from '#src/lib/materials/moving.ts'
import TransparentSpriteOutputsNode from '#src/lib/rendering/TransparentSpriteOutputsNode.ts'

import {gravity, net, tau} from './Water.ts'

type Spray = {
  count: number
  drain?: boolean
  height: number
  radius: number
  size: number
  y: number
}

// A cloud in one draw. Each drop has its own flight time, gravity and launch point.
// A slight change of azimuth on each jump keeps the trajectories from tracing spokes.
export default function spray(water: Water, {count, height, radius, size, y, drain = false}: Spray, tint: Vector) {
  const [x, , z] = cisternInflow.mouth
  const [cx, cz] = climbDrain.center
  const seed = mulberry32.create(drain ? 194 : 99)
  const random = () => mulberry32.sample(seed)
  const origins: Array<number> = []
  const launches: Array<number> = []
  const uvs: Array<number> = []
  const indices: Array<number> = []
  for (let i = 0; i < count; i++) {
    const angle = random() * tau
    const r = random() * radius
    const dx = drain ? (random() * 2 - 1) * radius : Math.cos(angle) * r
    const dz = drain ? random() * 0.06 - 0.056 : Math.sin(angle) * r
    const reach = drain ? 0.091 : 0.188
    const spread = (drain ? reach : reach - r) * (0.25 + 0.75 * random())
    const duration = Math.sqrt((0.07 + 0.93 * random() ** 2) * height * 8 / gravity)
    const width = (0.25 + random() ** 2 * 0.75) * size
    const phase = random()
    for (let j = 0; j < 4; j++) {
      origins.push((drain ? cx : x) + dx, y, (drain ? cz : z) + dz)
      launches.push(angle, spread, duration, phase)
      uvs.push(j % 2 * 2 - 1, Math.floor(j / 2) * 2 - 1, width)
    }
    const a = i * 4
    indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
  }
  const geometry = new BufferGeometry
  geometry.setAttribute('position', new Float32BufferAttribute(origins, 3))
  geometry.setAttribute('launch', new Float32BufferAttribute(launches, 4))
  geometry.setAttribute('corner', new Float32BufferAttribute(uvs, 3))
  geometry.setIndex(indices)
  geometry.computeBoundingSphere()
  geometry.boundingSphere!.radius += height + 0.25
  const material = new MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
  })
  const corner = attribute<'vec3'>('corner', 'vec3')
  const flight = attribute<'vec4'>('launch', 'vec4')
  const duration = flight.z
  material.positionNode = moving(seconds => {
    const cycle = seconds.div(duration).add(flight.w)
    const age = cycle.fract()
    const angle = flight.x.add(cycle.floor().mul(2.4).sin().mul(0.52))
    const delta = vec3(angle.cos().mul(drain ? 0.46 : 0.84), 0, angle.sin().mul(drain ? 1 : 1.24)).mul(flight.y)
    const lift = age.mul(age.oneMinus()).mul(duration.pow2()).mul(gravity / 2)
    const center = positionGeometry.add(delta.mul(age)).add(vec3(0, lift, 0))
    const velocity = delta.div(duration).add(vec3(0, float(0.5).sub(age).mul(duration).mul(gravity), 0))
    const motion = cameraViewMatrix.mul(vec4(velocity, 0)).xy
    const axis = motion.add(vec2(0, 0.0001)).normalize()
    const offset = axis.mul(corner.y.mul(motion.length().mul(1.12).add(1))).add(vec2(axis.y, axis.x.negate()).mul(corner.x))
    return center.add(cameraWorldMatrix.mul(vec4(offset.mul(corner.z), 0, 0)).xyz)
  })
  const drop = corner.xy
  const age = time.div(duration).add(flight.w).fract()
  const life = age.mul(age.oneMinus()).smoothstep(0, 0.07)
  const distance = drop.length()
  const rim = distance.smoothstep(0.24, 0.7)
  const glint = drop.add(vec2(0.23, -0.31)).length().smoothstep(0, 0.58).oneMinus()
  const filter = drop.fwidth().length().max(0.27)
  material.colorNode = tint.mul(rim.mul(0.27).add(glint.mul(1.5)).add(0.28))
  material.opacityNode = float(0.77).sub(distance).div(filter).add(0.5).clamp().mul(life).mul(float(2).div(filter).min(1))
  material.mrtNode = new TransparentSpriteOutputsNode
  water.add(drain ? 'cistern-drain-spray' : 'cistern-spray', geometry, material, 3)
}

// The momentary rim of water kicked up at the impact. Overlapping folded sheets
// tear into points before the free droplets take over.
export function splash(water: Water, y: number, inner: number, width: number, height: number, tint: Vector) {
  const [x, , z] = cisternInflow.mouth
  const sheet = net(5, 56, (u, v) => {
    const r = inner + width * v ** 1.3
    return {
      position: [x + Math.cos(tau * u) * r, y - 0.018 + height * v, z - Math.sin(tau * u) * r],
      uv: [u, v],
    }
  })
  const material = new MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
  })
  material.side = DoubleSide
  material.forceSinglePass = true
  const u = uv().x.mul(-tau)
  const v = uv().y
  material.positionNode = moving(seconds => {
    const reach = u.mul(7).sub(seconds.mul(8)).sin().mul(0.13).add(u.mul(13).add(seconds.mul(17)).cos().mul(0.155)).add(0.75)
    const kick = u.mul(5).add(seconds.mul(9)).sin().mul(width * 0.27).mul(v)
    return positionGeometry.add(vec3(u.cos().mul(kick), reach.sub(1).mul(height).mul(v), u.sin().mul(kick)))
  })
  const chaos = water.sample(vec2(uv().x.mul(2), v.mul(0.49).sub(time.mul(1.38))))
  const texture = water.sample(vec2(uv().x.mul(3), v.sub(time.mul(2.9))))
  const reach = v.add(chaos.wave.mul(0.38)).add(texture.wave.mul(0.52))
  const body = reach.smoothstep(0.16, 0.83).oneMinus().mul(v.smoothstep(0.82, 1).oneMinus())
  const tip = reach.smoothstep(0.38, 0.63)
  material.colorNode = mix(tint.mul(0.44), tint, texture.wave.add(0.45).clamp()).add(tint.mul(texture.bubbles.add(tip)))
  material.opacityNode = body.mul(chaos.bubbles.add(tip).add(0.51)).clamp().mul(v.smoothstep(0.06, 0.3)).mul(0.62)
  material.mrtNode = new TransparentSpriteOutputsNode
  water.add('cistern-splash', sheet, material, 2)
}
