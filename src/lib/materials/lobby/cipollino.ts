import type {StonePart} from './ashlar.ts'

import {float, Fn, If, mx_noise_float, mx_noise_vec3, positionWorld, vec2, vec3} from 'three/tsl'

import {insideBy} from '../filters.ts'
import {bandBy} from '../walls/localWallPlane.ts'
import {ashlar, fineNoise} from './ashlar.ts'

const width = 1.6
const sill = 0.88
const height = 3.64

/** The same pair of slices before and after the remaster, down to the last hairline. */
export default function cipollino(part: StonePart) {
  const {detail, noise, normal, pick, pixel, point: p, seam, shoulder} = ashlar(part, wall => {
    const grid = wall.sub(vec2(0, sill)).div(vec2(width, height))
    const pair = grid.x.mul(0.5).add(0.5)
    const leaf = pair.fract().sub(0.5)
    // Open two neighboring slices like a book. The saw kerf and the final polishing take a few millimeters off each face, so the finest veins don’t quite coincide.
    return {
      block: vec2(pair.floor(), grid.y.floor()),
      local: grid.fract().mul(vec2(width, height)),
      size: vec2(width, height),
      section: vec3(leaf.abs().mul(2 * width), wall.y, leaf.sign().mul(0.006)),
    }
  }, {
    gap: 0.004,
    bevel: 0.0035,
    depth: 0.0007,
  })
  // Inclined sheets of green mica folded in the pale marble. A broad drift divides into smaller fingers, some thin enough to become a single thread.
  const billow = noise(0.8)
  const ripple = noise(2.4)
  const curl = noise(7)
  const cloud = noise(19)
  const fleck = noise(52)
  const sand = noise(152)
  const grain = noise(430)
  const grit = detail(0.00095)
  const tooth = Fn(() => {
    const sample = float(0).toVar()
    If(grit.greaterThan(0), () => {
      sample.assign(mx_noise_float(p.mul(1060)).mul(grit))
    })
    return sample
  })()
  const fracture = cloud.mul(0.013).add(fleck.mul(0.005)).add(sand.mul(0.0022)).add(grain.mul(0.001))
  const fold = billow.mul(0.406).add(ripple.mul(0.12)).add(curl.mul(0.046)).add(fracture)
  const rake = pick(6).mul(0.716).add(0.44).mul(pick(3).sub(0.34).sign())
  const layer = p.x.add(p.z).mul(rake).add(p.y.mul(0.78)).add(fold.y)
  const flow = vec3(p.x, layer, p.z)
  const wash = mx_noise_vec3(flow.mul(vec3(0.95, 2.85, 0.95)))
  const filament = fineNoise(flow.mul(vec3(2.1, 8.3, 2.1)), detail(0.065))
  const silk = fineNoise(flow.mul(vec3(4.2, 24, 4.2)), detail(0.022))
  const spray = fineNoise(p.add(fracture).mul(10.3), detail(0.062))
  const lode = wash.x.add(filament.x.mul(0.49)).add(silk.x.mul(0.235)).add(spray.x.mul(0.12)).add(fleck.y.mul(0.092)).add(grain.y.mul(0.05))
  const mica = lode.smoothstep(0.01, 0.59)
  const ink = bandBy(lode.sub(0.45), 0.036, lode.fwidth().max(0.064)).mul(detail(0.021))
  const tint = pick(4).mul(0.3).add(billow.x.mul(0.32)).add(wash.y.mul(0.18)).add(curl.z.mul(0.11)).add(0.34).clamp()
  // White spar running across the grain where water found a fissure. The stream fades and returns as a hairline even on the deep green skirting and door cases.
  const cut = p.y.mul(0.82).sub(p.x.mul(0.74)).sub(p.z).add(fold.x.mul(1.26)).add(curl.x.mul(0.061)).add(fracture.z)
  const path = cut.mul(5.3).sin().abs().mul(0.189)
  const strength = ripple.z.add(cloud.y.mul(0.47)).add(fleck.x.mul(0.31)).smoothstep(-0.08, 0.45)
  const hair = curl.x.mul(0.49).add(wash.y).add(cloud.z.mul(0.23)).add(fleck.x.mul(0.12)).add(sand.z.mul(0.07))
  const threads = bandBy(hair, 0.016, hair.fwidth().max(0.04)).mul(spray.y.smoothstep(-0.2, 0.5)).mul(detail(0.009))
  const thread = bandBy(path, 0.0022, cut.fwidth().max(pixel.mul(2.1))).mul(detail(0.026))
  const halo = path.smoothstep(0, 0.05).oneMinus()
  const salt = halo.mul(0.31).add(thread.mul(0.62)).mul(strength).add(threads.mul(0.37)).min(1)
  const chalk = silk.y.mul(0.135).add(filament.y.mul(0.144)).add(wash.z.mul(0.09)).add(ripple.y.mul(0.1))
  const dust = cloud.x.mul(0.058).add(fleck.z.mul(0.085)).add(sand.x.mul(0.091)).add(grain.y.mul(0.115)).add(tooth.mul(0.13))
  // Center the field between the skirting and frieze. End the frieze behind the cornice so the pale panels continue above it on the north lunette.
  const rise = positionWorld.y
  const dy = rise.fwidth().mul(1.37)
  const band = rise.sub(sill + height / 2).abs().sub(height / 2)
  const surround = part === 'trim' ? float(1) : insideBy(band.negate(), dy).mul(insideBy(rise.sub(5.25), dy))
  return {
    band,
    chalk,
    curl,
    detail,
    dust,
    dy,
    filament,
    halo,
    ink,
    layer,
    lode,
    mica,
    normal,
    rise,
    salt,
    seam,
    shoulder,
    strength,
    surround,
    tint,
  }
}
