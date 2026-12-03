import type {Node} from 'three/webgpu'

import {cos, exp, float, Fn, If, Loop, max, min, mx_cell_noise_vec3, mx_noise_float, rotate, sin, vec2, vec3, vec4} from 'three/tsl'

type Scalar = Node<'float'>
type Point = Node<'vec2'>

/**
 * The image’s point to sample, the signed gap where the vortex shows through (negative inside the image) and an extra glint. The transition is a uniform, so only one branch runs for a portal, including the one prepared before the fusion opens.
 * Texture reads and screen derivatives belong outside this function: facet seams and scan lines cross pixel quads, and derivatives inside their branches would be undefined.
 */
export function imageTransition(p: Point, rho: Scalar, clock: Scalar, clarity: Scalar, surfacing: Scalar, transition: Scalar) {
  return Fn(() => {
    const unclear = float(1).sub(clarity)
    const outward = rho.min(1)
    const rimward = outward.pow(3)
    const bulged = p.mul(rimward.mul(0.2).add(0.8))
    const wobble = sin(clock.mul(1.7).add(rho.mul(5))).mul(0.06).sub(rimward.mul(sin(clock.mul(1.3)).mul(0.08).add(0.3)))
    const rippleAt = (point: Point) => vec2(sin(point.y.mul(8).add(clock.mul(3.1))), sin(point.x.mul(7).sub(clock.mul(2.7)))).mul(outward.mul(outward).mul(0.04).add(0.018))
    const rest = (point: Point) => {
      const turned = rotate(point, wobble) as unknown as Point
      return turned.add(rippleAt(turned))
    }
    const mapped = vec2(0).toVar('transitionPoint')
    const gap = float(0).toVar('transitionGap')
    const glint = float(0).toVar('transitionGlint')
    // Most of the ceremony holds an image or shows only the vortex. Skip the procedural motifs at those endpoints; the prepared pipeline is still shared.
    If(clarity.lessThanEqual(0), () => {
      mapped.assign(vec2(0))
      gap.assign(1)
    }).ElseIf(clarity.greaterThanEqual(1), () => {
      mapped.assign(rest(bulged))
      gap.assign(-1)
    }).ElseIf(transition.lessThan(0.5), () => {
      // Paint stirred in opposite directions as it surfaces and sinks, with fine slipping rings and drops of vortex between them.
      const stir = unclear.pow(1.3).mul(2.6).div(rho.mul(rho).add(0.08).pow(0.75)).mul(surfacing.mul(2).sub(1))
      const turned = rotate(bulged, stir.add(wobble)) as unknown as Point
      const still = rotate(p, stir) as unknown as Point
      const heading = still.div(max(rho, 0.001)).mul(0.6)
      const slip = mx_noise_float(vec3(heading, rho.mul(26))).mul(0.6).add(mx_noise_float(vec3(heading, rho.mul(9).add(7.3))).mul(0.4)).mul(unclear.pow(1.2)).mul(2.4)
      mapped.assign(rotate(turned.add(rippleAt(turned)), slip))
      const pour = mx_noise_float(vec3(still.mul(2), clock.mul(0.12))).mul(0.34).add(mx_noise_float(vec3(still.mul(5), clock.mul(0.12).add(3.7))).mul(0.16)).add(0.5)
      gap.assign(unclear.mul(1.45).sub(0.2).sub(pour.mul(1.05)))
    }).ElseIf(transition.lessThan(1.5), () => {
      // A mosaic of irregular glass facets pulls apart into the vortex. The closest two jittered sites give their common edge, and each facet shrinks around its own site.
      const grid = p.add(1).mul(3)
      const cell = grid.floor()
      const first = float(100).toVar('facetFirst')
      const second = float(100).toVar('facetSecond')
      const site = vec2(0).toVar('facetSite')
      const facet = vec3(0).toVar('facetSeed')
      // Sites stay in the middle 60% of their cell, so the closest is always among these nine.
      Loop(9, ({i}) => {
        const place = cell.add(vec2(float(i.mod(3)).sub(1), float(i.div(3)).sub(1)))
        const seed = mx_cell_noise_vec3(vec3(place, 2.1))
        const point = place.add(seed.xy.mul(0.6).add(0.2))
        const distance = grid.sub(point).lengthSq()
        const nearer = distance.lessThan(first)
        second.assign(nearer.select(first, second.min(distance)))
        site.assign(nearer.select(point, site))
        facet.assign(nearer.select(seed, facet))
        first.assign(first.min(distance))
      })
      const pivot = site.div(3).sub(1)
      const point = pivot.add(p.sub(pivot).div(float(1).sub(unclear.mul(0.58)))).add(facet.xy.sub(0.5).mul(unclear.mul(0.48)))
      mapped.assign(rest(point.mul(rimward.mul(0.2).add(0.8))))
      const edge = second.sqrt().sub(first.sqrt())
      const seam = unclear.mul(0.13).sub(edge)
      const missing = unclear.mul(1.7).sub(facet.z.mul(1.1).add(0.4))
      gap.assign(max(seam, missing))
      glint.assign(exp(seam.abs().mul(-35)).mul(0.65))
    }).ElseIf(transition.lessThan(2.5), () => {
      // A luminous wave spreads from the center, with concentric ripples refracting the image behind its front.
      const wave = sin(rho.mul(25).sub(clock.mul(9)))
      const front = rho.sub(clarity.mul(1.35).sub(0.2)).add(wave.mul(unclear).mul(0.055))
      const point = p.add(p.div(max(rho, 0.001)).mul(wave.mul(unclear).mul(0.16)))
      mapped.assign(rest(point.mul(rimward.mul(0.2).add(0.8))))
      gap.assign(front)
      glint.assign(exp(front.abs().mul(-20)).mul(3).add(cos(rho.mul(25).sub(clock.mul(9))).max(0).pow(6).mul(2.2)))
    }).Else(() => {
      // Staggered spectral ribbons slide into place behind a traveling scan, then join seamlessly into the picture.
      const strips = p.y.add(p.x.mul(0.32)).add(1.4).mul(7)
      const seed = mx_cell_noise_vec3(vec3(strips.floor(), 5.4, 1.7))
      const point = p.add(vec2(seed.x.sub(0.5).mul(unclear).mul(0.55), sin(p.x.mul(15).add(clock.mul(5))).mul(unclear).mul(0.025)))
      mapped.assign(rest(point.mul(rimward.mul(0.2).add(0.8))))
      const front = unclear.mul(3.5).sub(p.y.add(p.x.mul(0.32)).add(1.65)).add(seed.y.sub(0.5).mul(0.3))
      const seam = unclear.mul(0.08).sub(min(strips.fract(), float(1).sub(strips.fract())))
      gap.assign(max(front, seam))
      glint.assign(exp(front.abs().mul(-22)).mul(1.4).add(exp(seam.abs().mul(-38)).mul(0.55)))
    })
    return vec4(mapped, gap, glint)
  })()
}
