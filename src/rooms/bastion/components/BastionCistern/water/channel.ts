import type Water from './Water.ts'
import type {Float, Pair, Vector} from './Water.ts'

import {lerp, smoothstep} from 'math'
import {attribute, float, mix, positionGeometry, time, uv, vec2, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {cisternInflow, cisternChannel as course} from '#src/lib/gallery/cistern/cistern.ts'
import {climbDrain} from '#src/lib/gallery/climb.ts'
import {mergeParts} from '#src/lib/geometry.ts'
import {visibleDetail, worldNormalToView} from '#src/lib/materials/filters.ts'
import {lightIndoors} from '#src/lib/materials/lights/index.ts'
import moving from '#src/lib/materials/moving.ts'

import {outlet, ribbons, widthAt} from './spill.ts'
import {eye, fillLight, net, vault} from './Water.ts'

export const {bore, length, bottom} = course
export const strike = cisternInflow.along
export const at = uv()
export const x = at.x
export const s = at.y
export const below = s.sub(strike)
export const radius = vec2(x, below).length()
export const footprint = x.fwidth().max(s.fwidth())
export const bank = attribute<'float'>('waterBank', 'float').sub(x.abs())

type Finish = {
  body: Vector
  foam: Float
  glow: Vector
  opacity: Float
  slope: Pair
  spillLight: (ribbon: Float, foam: Float) => Vector
}

type Fill = {
  air: number
  depth: number
  lip: number
  /** fraction of the width the falling sheet loses to contraction */
  taper: number
}

// A packet of waves leaving the strike. Slope rather than height, so the narrow
// glints stay round even in a macro view. The tail stretches with the current.
export function rings(distance: Float, phase: Float, frequency: number, reach: number) {
  const angle = distance.mul(frequency).sub(phase)
  const slope = angle.cos().add(angle.mul(2).cos().mul(0.31))
  const strength = distance.mul(-1 / reach).exp().mul(visibleDetail(footprint, 3 / frequency))
  return vec2(x, below).div(radius.max(0.005)).mul(slope.mul(strength))
}

// Meter coordinates following the bend and moving downstream. A bounded shear,
// never speed(u) × time: the latter stretches patterns to infinity as the game runs.
export function current(water: Water, speed: number) {
  // At the head the surface flows back toward the ramp and slows down there.
  const backwater = below.min(0)
  const carried = s.sub(backwater.mul(2)).add(backwater.pow2().mul(0.95)).sub(time.mul(speed))
  const push = water.sample(vec2(x.mul(0.79).add(backwater.mul(0.19)), carried.mul(0.64)))
  const wash = water.sample(vec2(carried.mul(0.91), x.mul(1.48).add(time.mul(0.073))))
  const path = vec2(x.add(push.wave.mul(0.046)), carried.add(x.mul(x).mul(1.8)).add(wash.wave.mul(0.036)))
  const curl = water.sample(path.mul(vec2(1.91, 1.35)).add(wash.wave.mul(0.046)))
  const fleck = water.sample(path.mul(vec2(4.4, 3.27)).add(push.slope.mul(0.025)))
  return {
    push,
    wash,
    path,
    curl,
    fleck,
  }
}

// Quiet water backs up level to the ramp. The race slopes with the stone,
// drawing down as it accelerates through the culvert. Depths are over the invert.
export function channel(water: Water, {air, depth, lip, taper}: Fill, elevation: (seconds: Float) => Float, surface: Finish) {
  const stations = [
    // Start *inside* the ramp. It clips its own curved shoreline.
    ...Array.from({length: 48}, (_, i) => lerp(course.head[0], 2.4, i / 48)),
    ...Array.from({length: 94}, (_, i) => lerp(2.4, length - 0.8, i / 94)),
    ...Array.from({length: 13}, (_, i) => lerp(length - 0.8, length, i / 12)),
  ]
  const channelMesh = net(stations.length - 1, 8, (u, _, row) => {
    const along = stations[row]
    const {point: [cx, , cz], direction: [dx, , dz]} = course.at(along)
    const side = (u * 2 - 1) * lerp(bore + 0.005, widthAt(lip), smoothstep(length - 0.14, length, along))
    const level = bottom(Math.max(strike, along)) + lerp(depth, lip, smoothstep(length - 0.83, length, along))
    return {
      position: [cx - dz * side / Math.hypot(dx, dz), level, cz + dx * side / Math.hypot(dx, dz)],
      uv: [side, along],
      waterBank: [widthAt(level - bottom(along))],
      waterRun: [dx, dz],
      waterTilt: [0, 1],
    }
  })
  const run = attribute<'vec2'>('waterRun', 'vec2')
  const tilt = attribute<'vec2'>('waterTilt', 'vec2')
  const spill = outlet(lip, taper)
  const geometry = mergeParts([channelMesh, spill.geometry])
  const stream = ribbons(water, spill, air)
  const over = spill.fall.smoothstep(0, 0.34)
  const along = vec3(run.x, tilt.x.negate(), run.y.mul(tilt.y))
  const across = vec3(run.y.negate(), 0, run.x)
  const meniscus = bank.max(0).mul(-145).exp().mul(x.sign()).mul(0.34).mul(visibleDetail(footprint, 0.027))
  const slope = mix(surface.slope.add(vec2(meniscus, -course.fall)), stream.slope, over)
  const normal = vec3(0, tilt.y, tilt.x).sub(across.mul(slope.x)).sub(along.mul(slope.y)).normalize()
  const foam = mix(surface.foam, stream.foam, over).clamp()
  const glow = mix(surface.glow, surface.spillLight(stream.ribbon, foam), over)
  const ambient = mix(fillLight, float(1), s.smoothstep(length - 0.84, length))
  const sideLight = bank.smoothstep(-0.02, 0.08).mul(0.64).add(0.36)
  const material = lightIndoors(new MeshStandardNodeMaterial({
    transparent: true,
    envMapIntensity: 0.42,
  }))
  material.positionNode = moving(seconds => positionGeometry.add(vec3(0, elevation(seconds).mul(s.smoothstep(length - 0.18, length).oneMinus()), 0)).add(spill.pleat(seconds)))
  material.normalNode = worldNormalToView(normal)
  material.roughnessNode = foam.mul(0.31).add(0.144).add(over.mul(0.049))
  material.colorNode = mix(surface.body, vec3(0.71, 0.85, 0.84), foam.mul(over.mul(-0.68).add(1))).mul(sideLight)
  material.emissiveNode = vault(normal).mul(foam.mul(-0.8).add(1)).add(vec3(0.1, 0.14, 0.16).mul(foam)).mul(ambient).add(glow).mul(sideLight)
  material.opacityNode = mix(mix(surface.opacity, stream.opacity, over), float(1), eye.dot(normal).abs().oneMinus().clamp().pow(3).max(foam)).mul(positionGeometry.y.smoothstep(-0.128, -0.012))
  water.add('cistern-water', geometry, material)
}

// Below the grate. The aerated patch extends the width of the arriving sheet,
// then radiates out into still water under the frame.
export function sump(water: Water, body: Vector, glow: Vector, churn: number) {
  const {center: [cx, cz], size: [width, depth]} = climbDrain
  const mesh = net(1, 1, (u, v) => ({
    position: [cx + (u - 0.5) * width, -0.116, cz - (v - 0.5) * depth],
    uv: [(u - 0.5) * width, (v - 0.5) * depth],
  }))
  const field = water.sample(at.mul(3.2).add(time.mul(vec2(0.19, 0.89))))
  const waves = water.sample(at.mul(1.8).sub(time.mul(0.38)))
  const boil = at.mul(vec2(0.8, 2.4)).length().smoothstep(0.04, 0.27).oneMinus()
  const normal = vec3(waves.slope.x, 1, waves.slope.y).add(vec3(field.slope.x, 0, field.slope.y).mul(boil)).normalize()
  const foam = boil.mul(field.bubbles.add(waves.wave.mul(0.43)).add(0.24)).mul(churn).clamp()
  const material = lightIndoors(new MeshStandardNodeMaterial({roughness: 0.21}))
  material.normalNode = worldNormalToView(normal)
  material.colorNode = mix(body.mul(0.42), vec3(0.36, 0.45, 0.46), foam)
  material.emissiveNode = glow.mul(boil).mul(field.wave.add(1)).add(vault(normal).mul(0.74))
  water.add('cistern-drain-water', mesh, material)
}
