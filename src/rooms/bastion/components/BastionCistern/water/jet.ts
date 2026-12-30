import type Water from './Water.ts'
import type {Float, Pair, Vector} from './Water.ts'

import {attribute, mix, positionGeometry, time, uv, vec2, vec3} from 'three/tsl'
import {MeshBasicNodeMaterial} from 'three/webgpu'

import {cisternInflow} from '#src/lib/gallery/cistern/cistern.ts'
import moving from '#src/lib/materials/moving.ts'
import TransparentSpriteOutputsNode from '#src/lib/rendering/TransparentSpriteOutputsNode.ts'

import {eye, fillLight, gravity, net, tau, vault} from './Water.ts'

export type Flight = {
  speed: number
  y: number
}

export const duration = ({speed, y}: Flight) => (Math.sqrt(speed ** 2 + 2 * gravity * (cisternInflow.mouth[1] - y)) - speed) / gravity

// u goes round once, v measures flight in seconds, so the water actually accelerates.
const u = uv().x
const age = uv().y
export const radial = attribute<'vec2'>('jetRadial', 'vec2')

export type Jet = ReturnType<typeof jet>

export default function jet(water: Water, flight: Flight, sides: number, rows: number, width: (progress: number, age: number) => number) {
  const [x, y, z] = cisternInflow.mouth
  const end = duration(flight)
  const mesh = net(rows, sides, (around, v) => {
    const t = v * (end + 0.016) - 0.009
    const r = width(Math.max(0, t / end), Math.max(0, t))
    const [dx, dz] = [Math.cos(tau * around), Math.sin(tau * around)]
    return {
      position: [x + r * dx, v === 0 ? y + 0.052 : y - flight.speed * t - gravity * t ** 2 / 2, z + r * dz],
      uv: [around, t],
      jetRadial: [dx, dz],
      jetRadius: [r],
    }
  })
  const material = new MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
  })
  material.mrtNode = new TransparentSpriteOutputsNode
  water.add('cistern-falling-water', mesh, material, 1)
  const progress = age.div(end).clamp()
  const emission = time.sub(age)
  const turn = u.mul(tau)
  const r = attribute<'float'>('jetRadius', 'float')
  const animate = (shape: (emitted: Float) => Pair) => {
    material.positionNode = moving(seconds => {
      const shift = shape(seconds.sub(age)).mul(progress.smoothstep(0, 0.19))
      return positionGeometry.add(vec3(shift.x, 0, shift.y))
    })
  }
  // Slow twist in the folds, stretched vertical threads and tiny moving corrugations.
  const sweep = u.add(age.mul(0.26)).add(emission.mul(3.1).sin().mul(0.079))
  const fold = water.sample(vec2(sweep, emission.mul(1.86)))
  const grain = water.sample(vec2(sweep.mul(3).add(fold.wave.mul(0.18)), emission.mul(3.6)))
  const fine = water.sample(vec2(u.mul(7).add(fold.wave.mul(0.22)), emission.mul(4.3)))
  const refraction = fold.slope.add(grain.slope.mul(0.72)).add(fine.slope.mul(0.25))
  const normal = vec3(radial.x.sub(radial.y.mul(refraction.x)), refraction.y.mul(0.57), radial.y.add(radial.x.mul(refraction.x))).normalize()
  const edge = normal.dot(eye).abs().oneMinus().clamp().pow(2)
  const reflection = vault(normal).mul(1.34)
  return {
    animate,
    turn,
    progress,
    fold,
    grain,
    fine,
    r,
    edge,
    reflection,
    material,
  }
}

/** Silvery glass in the neck of a jet, whitening as it picks up air. */
export function silver(stream: Jet, foam: Float, color: Vector) {
  const {edge, reflection, fold, grain} = stream
  const caustic = fold.wave.add(grain.wave.mul(0.45)).smoothstep(0.18, 0.7)
  const glass = color.mul(fold.wave.mul(0.61).add(0.76)).add(vec3(0.29, 0.47, 0.52).mul(caustic))
  return mix(glass, vec3(0.47, 0.61, 0.67).mul(grain.wave.mul(0.71).add(0.81)), foam)
    .add(vec3(0.134, 0.192, 0.196).mul(edge)).add(reflection).mul(stream.progress.smoothstep(0, 0.11).mul(0.63).add(0.37)).mul(fillLight)
}
