import type {Node} from 'three/webgpu'

import {cos, exp, float, Fn, If, int, max, mx_noise_float, rotate, sin, smoothstep, Switch, vec2, vec3, vec4} from 'three/tsl'

import {avatarTransitions} from './avatarTransitions.ts'

type Float = Node<'float'>
type Point = Node<'vec2'>
type Mapping = {
  gap: Float
  point: Point
  shade?: Float
  slip?: Float
}
const turn = (point: Point, angle: Float) => rotate(point, angle) as unknown as Point
/** xy: where the curved glass samples the picture; z: signed reveal front (negative shows the image); w: brightness of a moving surface. A branch on uniforms lets one prewarmed shader run only the chosen transition; all texture sampling follows it. */
export function avatarProjection(mode: Node<'int'>, p: Point, rho: Float, angle: Float, clarity: Float, clock: Float, surfacing: Float) {
  return Fn(() => {
    const projection = vec4(p, -2, 1).toVar()
    const slipAngle = float(0).toVar()
    const apply = ({gap, point, shade, slip}: Mapping) => {
      projection.assign(vec4(point, gap, shade ?? 1))
      if (slip) {
        slipAngle.assign(slip)
      }
    }
    If(clarity.lessThanEqual(0), () => {
      projection.z.assign(2)
    }).ElseIf(clarity.lessThan(1), () => {
      const unclear = float(1).sub(clarity)
      const direction = surfacing.mul(2).sub(1)
      Switch(mode)
        .Case(int(avatarTransitions.iris), () => {
          apply(iris(p, rho, angle, clarity))
        })
        .Case(int(avatarTransitions.louvers), () => {
          apply(louvers(p, clarity))
        })
        .Case(int(avatarTransitions.undertow), () => {
          apply(undertow(p, clarity, clock))
        })
        .Default(() => {
          apply(stir(p, rho, unclear, clock, direction))
        })
    })
    // The same lens at rest in every mode. It bulges, ripples and drags the picture slightly toward the rim.
    const outward = rho.min(1)
    const rimward = outward.pow(3)
    const bulged = projection.xy.mul(rimward.mul(0.2).add(0.8))
    const bend = sin(clock.mul(1.7).add(rho.mul(5))).mul(0.06).sub(rimward.mul(sin(clock.mul(1.3)).mul(0.08).add(0.3)))
    const turned = turn(bulged, bend)
    const ripple = vec2(sin(turned.y.mul(8).add(clock.mul(3.1))), sin(turned.x.mul(7).sub(clock.mul(2.7)))).mul(outward.mul(outward).mul(0.04).add(0.018))
    return vec4(turn(turned.add(ripple), slipAngle), projection.zw)
  })()
}
/** The original stirred paint. The same twist winds both the image and the drops of vortex poured into it; the final slip draws fine streaks out of its colors. */
function stir(p: Point, rho: Float, unclear: Float, clock: Float, direction: Float) {
  const twist = unclear.pow(1.3).mul(2.6).div(rho.mul(rho).add(0.08).pow(0.75)).mul(direction)
  const still = turn(p, twist)
  const heading = still.div(max(rho, 0.001)).mul(0.6)
  const slip = mx_noise_float(vec3(heading, rho.mul(26))).mul(0.6).add(mx_noise_float(vec3(heading, rho.mul(9).add(7.3))).mul(0.4)).mul(unclear.pow(1.2)).mul(2.4)
  const pour = mx_noise_float(vec3(still.mul(2), clock.mul(0.12))).mul(0.34).add(mx_noise_float(vec3(still.mul(5), clock.mul(0.12).add(3.7))).mul(0.16)).add(0.5)
  const gap = unclear.mul(1.45).sub(0.2).sub(pour.mul(1.05))
  return {
    point: still,
    gap,
    slip,
  }
}
/** A six-leaved iris opens from the center. Its curled glass petals sweep around the aperture, refracting a second, twisted impression of the image along its lip. */
function iris(p: Point, rho: Float, angle: Float, clarity: Float) {
  const motion = clarity.mul(clarity.oneMinus()).mul(4)
  const leaf = angle.mul(6).add(rho.mul(5.5).sub(clarity.mul(5)))
  const flute = cos(leaf).mul(0.23).add(cos(leaf.mul(2)).mul(0.04))
  const aperture = clarity.mul(1.47).sub(0.19).add(flute.mul(motion).mul(smoothstep(0.04, 0.28, rho)))
  const gap = rho.sub(aperture).mul(2.6)
  const lip = exp(gap.abs().mul(-4)).mul(motion)
  return {
    point: turn(p, lip.mul(sin(leaf)).mul(0.28)),
    gap,
    shade: lip.mul(cos(leaf)).mul(0.48).add(1),
  }
}
/** A fan of silver ribbons, each carrying its own strip of the image. They bow as they turn edge-on, then settle flush like the blades of a shutter. */
function louvers(p: Point, clarity: Float) {
  const normal = vec2(0.8, 0.6)
  const along = p.dot(vec2(-0.6, 0.8))
  const bow = sin(along.mul(4.2).sub(clarity.mul(4))).mul(clarity).mul(clarity.oneMinus()).mul(0.35)
  const lanes = p.dot(normal).add(bow).mul(4)
  const lane = lanes.floor()
  const local = lanes.fract().sub(0.5)
  const delay = lane.add(4).clamp(0, 7).mul(0.045)
  const width = smoothstep(delay, delay.add(0.685), clarity)
  const face = local.div(width.max(0.08))
  const across = face.sub(local).div(4)
  const gap = local.abs().mul(2).sub(width).add(smoothstep(0, 0.16, width).oneMinus().sub(smoothstep(0.84, 1, width)).mul(0.35))
  // Each polished face flashes as it tilts through the light, then lies flat with its neighbors.
  const glint = exp(face.add(width).sub(0.6).mul(7).pow2().negate())
  return {
    point: p.add(normal.mul(across)),
    gap,
    shade: width.oneMinus().mul(glint.mul(1.15).sub(0.56)).add(1),
  }
}
/** The picture wells up under a silver meniscus. Short ripples ride a long swell; their refraction bunches up the image just under the moving waterline. */
function undertow(p: Point, clarity: Float, clock: Float) {
  const swell = p.x.mul(4.6).add(clock.mul(3))
  const chop = p.x.mul(13).sub(clock.mul(4.5))
  const waterline = clarity.mul(2.8).sub(1.4).add(sin(swell).mul(0.12)).add(sin(chop).mul(0.045))
  const depth = waterline.sub(p.y)
  const wake = exp(depth.abs().mul(-4)).mul(clarity).mul(clarity.oneMinus()).mul(4)
  const caustic = sin(depth.mul(22).add(swell)).mul(0.07)
  const refraction = vec2(cos(swell).mul(0.1).add(cos(chop).mul(0.045)), caustic.add(0.16)).mul(wake)
  return {
    point: p.add(refraction),
    gap: depth.mul(-2),
  }
}
