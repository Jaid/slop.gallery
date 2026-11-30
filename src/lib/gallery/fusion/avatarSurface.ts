import type {AvatarTransition} from './avatarTransitions.ts'
import type {Node} from 'three/webgpu'

import {cos, exp, float, If, int, mix, mx_noise_float, rotate, sin, smoothstep, Switch, vec2, vec3} from 'three/tsl'

import {avatarTransitions} from './avatarTransitions.ts'

type Float = Node<'float'>
type Point = Node<'vec2'>
/** In radii of the disc, before the aspect crop. Light is added over the vortex as well as over the picture. */
type Surface = {
  at: Point
  coverage: Float
  light: Float
  shade: Float
}
type Inputs = {
  clarity: Float
  clock: Float
  p: Point
  rho: Float
  surfacing: Float
}
type Motif = (inputs: Inputs) => Surface & {slip?: Float}

const turn = (point: Point, angle: Float | number) => rotate(point, angle) as unknown as Point
const bell = (distance: Float, size: number) => {
  const scaled = distance.div(size)
  return exp(scaled.mul(scaled).negate())
}
/** Paint stirred in opposite directions as it surfaces and sinks. Drops of vortex wind up with it, stretching into milky veins. */
const stir: Motif = ({clarity, clock, p, rho, surfacing}) => {
  const unclear = clarity.oneMinus()
  const spin = unclear.pow(1.3).mul(2.6).div(rho.mul(rho).add(0.08).pow(0.75)).mul(surfacing.mul(2).sub(1))
  const still = turn(p, spin)
  const heading = still.div(rho.max(0.001)).mul(0.6)
  const slip = mx_noise_float(vec3(heading, rho.mul(26))).mul(0.6).add(mx_noise_float(vec3(heading, rho.mul(9).add(7.3))).mul(0.4)).mul(unclear.pow(1.2)).mul(2.4)
  const pour = mx_noise_float(vec3(still.mul(2), clock.mul(0.12))).mul(0.34).add(mx_noise_float(vec3(still.mul(5), clock.mul(0.12).add(3.7))).mul(0.16)).add(0.5)
  const gap = unclear.mul(1.45).sub(0.2).sub(pour.mul(1.05))
  const soft = gap.fwidth().add(0.07)
  return {
    at: still,
    slip,
    coverage: smoothstep(soft, soft.negate(), gap),
    shade: bell(gap.add(0.1), 0.08).mul(0.3).oneMinus(),
    light: bell(gap.sub(0.05), 0.08).mul(0.35),
  }
}
/** A crescent emerges from behind a passing moon. The limb lenses the picture and carries a single brilliant bead around its corona. */
const eclipse: Motif = ({clarity, p}) => {
  const fromMoon = p.sub(vec2(0.96, -0.28).mul(clarity.mul(2.22).add(0.08)))
  const distance = fromMoon.length()
  const normal = fromMoon.div(distance.max(0.001))
  const limb = distance.sub(1.16)
  const soft = limb.fwidth().max(0.006)
  const transit = clarity.mul(clarity.oneMinus()).mul(4)
  const corona = exp(limb.abs().mul(-14)).mul(transit)
  const arc = clarity.mul(1.8).add(Math.PI - 0.9)
  const bead = fromMoon.sub(vec2(cos(arc), sin(arc)).mul(1.16)).abs()
  const rays = exp(bead.dot(vec2(-13, -150))).add(exp(bead.dot(vec2(-110, -24))))
  return {
    at: p.sub(normal.mul(corona).mul(0.16)),
    coverage: smoothstep(soft.negate(), soft, limb),
    shade: corona.mul(0.38).oneMinus(),
    light: corona.mul(bell(limb, 0.024).mul(0.7).add(0.2)).add(rays.mul(transit).mul(1.8)),
  }
}
/** A bank of oblique louvers tips from edge-on to face-on in a wave. Each carries its slice of the image, foreshortened as it turns through the light. */
const louvers: Motif = ({clarity, p}) => {
  const across = vec2(-0.28, 0.96)
  const stripe = p.dot(across).mul(4)
  const local = stripe.fract().sub(0.5)
  const delay = stripe.floor().add(4).mul(0.06).clamp(0, 0.45)
  const opening = clarity.mul(1.45).sub(delay).clamp()
  const face = sin(opening.mul(Math.PI / 2))
  // Filter at the continuous stripe coordinate’s footprint, not across a jump to the next louver.
  const soft = stripe.fwidth().max(0.005)
  const edge = mix(soft.negate(), soft.add(0.5), face).sub(local.abs())
  const coverage = smoothstep(soft.negate(), soft, edge)
  const unfolded = local.div(face.max(0.01)).clamp(-0.5, 0.5)
  const sheen = bell(opening.sub(0.44).sub(unfolded.mul(0.24)), 0.13)
  return {
    at: p.add(across.mul(unfolded.sub(local).div(4))),
    coverage,
    shade: face.mul(0.62).add(0.38),
    light: sheen.mul(coverage).mul(0.48),
  }
}
/** Stars flare, meet tip to tip, then leave smaller stars of vortex winking out between them. The field and the refraction are continuous across the lattice. */
const starfield: Motif = ({clarity, p, rho}) => {
  const grid = turn(p, 0.31).mul(3.4)
  const sky = grid.add(vec2(sin(grid.y.mul(1.3).add(grid.x.mul(0.6))), sin(grid.x.mul(1.2).sub(grid.y.mul(0.4)))).mul(0.27))
  // Mirror-symmetric pinches at both ends of each axis make four-point stars in the picture and in its negative space.
  const axis = sky.fract().sub(0.5).abs().mul(2)
  const root = axis.sqrt()
  const pinch = root.div(root.add(axis.oneMinus().sqrt()))
  const field = pinch.x.add(pinch.y).mul(0.5)
  const delay = mx_noise_float(vec3(grid.mul(0.6), 7)).mul(0.34).add(0.2).clamp(0, 0.4).add(rho.min(1).mul(0.16))
  const growth = clarity.mul(1.56).sub(delay).clamp()
  const soft = field.fwidth().mul(0.5).max(0.008)
  const edge = mix(soft.negate(), soft.add(1), growth).sub(field)
  const spark = growth.mul(growth.oneMinus()).mul(4)
  const refracted = turn(sky.mul(2 * Math.PI).sin(), -0.31).mul(growth.oneMinus().mul(0.055))
  return {
    at: p.add(refracted),
    coverage: smoothstep(soft.negate(), soft, edge),
    shade: bell(edge.sub(0.075), 0.05).mul(spark).mul(0.32).oneMinus(),
    light: bell(edge, 0.035).mul(spark).mul(bell(growth.sub(0.3), 0.18).mul(0.75).add(0.35)),
  }
}
const motifs = {
  stir,
  eclipse,
  louvers,
  starfield,
} satisfies Record<AvatarTransition, Motif>

/** Called inside the disc’s fragment Fn. Only the selected motif runs, and only between the hidden and held poses. Both branches are uniform across the draw. */
export function avatarSurface(inputs: Inputs, transition: Node<'int'>): Surface {
  const {clarity, clock, p, rho} = inputs
  const point = p.toVar('avatarPoint')
  const slip = float(0).toVar('avatarSlip')
  const coverage = clarity.toVar('avatarCoverage')
  const shade = float(1).toVar('avatarShade')
  const light = float(0).toVar('avatarLight')
  If(clarity.greaterThan(0).and(clarity.lessThan(1)), () => {
    const branch = Switch(transition)
    for (const [index, motif] of avatarTransitions.entries()) {
      branch.Case(int(index), () => {
        const sample = motifs[motif](inputs)
        point.assign(sample.at)
        if (sample.slip) {
          slip.assign(sample.slip)
        }
        coverage.assign(sample.coverage)
        shade.assign(sample.shade)
        light.assign(sample.light)
      })
    }
  })
  // All motifs settle onto the same bulging, rippling glass. In stirred paint the rings slip past one another, carrying their ripples with them.
  const outward = rho.min(1)
  const rimward = outward.pow(3)
  const bend = sin(clock.mul(1.7).add(rho.mul(5))).mul(0.06).sub(rimward.mul(sin(clock.mul(1.3)).mul(0.08).add(0.3)))
  const bent = turn(point.mul(rimward.mul(0.2).add(0.8)), bend)
  const ripple = vec2(sin(bent.y.mul(8).add(clock.mul(3.1))), sin(bent.x.mul(7).sub(clock.mul(2.7)))).mul(outward.mul(outward).mul(0.04).add(0.018))
  return {
    at: turn(bent.add(ripple), slip),
    coverage,
    light,
    shade,
  }
}
