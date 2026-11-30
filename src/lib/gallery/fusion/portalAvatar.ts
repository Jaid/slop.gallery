import type {Node, TextureNode} from 'three/webgpu'

import {cos, dot, exp, float, Fn, fwidth, If, max, mix, mx_fractal_noise_float, mx_noise_float, rotate, sin, smoothstep, step, vec2, vec3, vec4} from 'three/tsl'

import {avatarTransitions} from './avatarTransitions.ts'

type Float = Node<'float'>
type Point = Node<'vec2'>
type RGB = Node<'vec3'>

const turn = (point: Point, angle: Float | number) => rotate(point, angle) as unknown as Point
const bell = (distance: Float, width: Float | number) => exp(distance.div(width).pow2().negate())
/** Packs a moving front into the sampling point (xy), coverage (z) and edge glow (w). A negative gap exposes the avatar. */
function front(point: Point, gap: Float, pixel: Float, width: number, strength: number) {
  const covered = smoothstep(pixel, pixel.negate(), gap)
  const glow = bell(gap, pixel.add(width)).mul(strength)
  return vec4(point, covered, glow)
}
/** Six curved shutter blades unwind from the center, bending the picture as they open. */
function iris(bulged: Point, angle: Float, rho: Float, clarity: Float, pixel: Float) {
  const closed = clarity.oneMinus()
  const blade = cos(angle.mul(6).sub(rho.mul(4.6)).add(closed.mul(5.2))).mul(0.5).add(0.5).pow(1.4)
  const gap = rho.add(blade.mul(0.48)).sub(clarity.mul(1.62)).add(0.09)
  const glass = turn(bulged, closed.pow(1.3).mul(rho.mul(-0.7).add(0.95))).mul(closed.mul(0.32).add(1))
  return front(glass, gap, pixel.mul(1.4), 0.022, 0.95)
}
const loomAngle = 0.27
/** Alternating bands thread in from opposite sides, locking together as the last bands catch up. */
function loom(bulged: Point, p: Point, clarity: Float, pixel: Float) {
  const axes = turn(p, -loomAngle)
  const rows = axes.y.mul(5.4).add(0.5)
  const row = rows.floor()
  const side = row.mod(2).mul(2).sub(1)
  const delay = sin(row.mul(2.4).add(1.8)).mul(0.09).add(0.09)
  const advance = clarity.sub(delay).div(float(0.94).sub(delay)).clamp(0, 1)
  const lag = advance.oneMinus()
  const gap = axes.x.mul(side).add(1.07).sub(advance.mul(2.22))
  const shifted = bulged.add(vec2(Math.cos(loomAngle), Math.sin(loomAngle)).mul(side.mul(lag.pow(1.7)).negate().mul(0.62)))
  // Leave a thin glowing join between the ribbons until they land flush.
  const seam = float(0.5).sub(rows.fract().sub(0.5).abs()).div(5.4)
  const join = lag.mul(0.015)
  const slit = smoothstep(join.sub(pixel), join.add(pixel), seam)
  const stripe = front(shifted, gap, pixel, 0.025, 0.95)
  const glint = bell(seam.sub(join), pixel.add(0.008)).mul(stripe.z).mul(lag).mul(0.65)
  return vec4(stripe.xy, stripe.z.mul(mix(1, slit, smoothstep(0, 0.2, lag))), stripe.w.add(glint))
}
const dotAngle = -0.46
const dotsPerRadius = 9
type AvatarSite = {
  angle: Float
  aspect: Float
  avatarTransition: Float
  clarity: Float
  clock: Float
  crystal: Float
  energy: Float
  image: TextureNode
  ingredientCount: Float
  ingredients: ReadonlyArray<TextureNode>
  marble: Float
  p: Point
  rho: Float
  rim: Node<'color'>
  surfacing: Float
  swirl: Node<'color'>
  swirled: Float
  swirlPoint: Point
}

/** Composites the current avatar and its transition front onto the portal. The branches are all uniform across the draw, including around texture samples and derivatives. */
export function portalAvatar(base: RGB, site: AvatarSite): RGB {
  const {angle, aspect, avatarTransition, clarity, clock, crystal, energy, image, ingredientCount, ingredients, marble, p, rho, rim, swirl, swirled, swirlPoint} = site
  return Fn(() => {
    const color = base.toVar('portalDiscColor')
    If(clarity.greaterThan(0), () => {
      const unclear = clarity.oneMinus()
      const rimward = rho.min(1).toVar('avatarRimward')
      const bulged = p.mul(rimward.pow(3).mul(0.2).add(0.8))
      const pixel = max(fwidth(p.x), fwidth(p.y)).max(0.0001).toVar('avatarPixel')
      const surface = vec4(0).toVar('avatarSurface')
      const shade = float(1).toVar('avatarShade')
      If(avatarTransition.equal(avatarTransitions.iris), () => {
        surface.assign(iris(bulged, angle, rho, clarity, pixel))
      }).ElseIf(avatarTransition.equal(avatarTransitions.loom), () => {
        surface.assign(loom(bulged, p, clarity, pixel))
      }).ElseIf(avatarTransition.equal(avatarTransitions.halftone), () => {
        surface.assign(halftone(bulged, p, clarity, pixel))
      }).Else(() => {
        const stirred = vortex(site, bulged, p, unclear, rimward)
        surface.assign(stirred.surface)
        shade.assign(stirred.shade)
      })
      // Cover the disc with the image at its native aspect ratio. Never show UVs outside the photograph.
      const half = vec2(aspect, 1).div(aspect.min(1)).mul(1.04)
      const imageUV = surface.xy.div(half.mul(2)).add(0.5).toVar('portalImageUV')
      const split = p.div(max(rho, 0.001)).mul(unclear.mul(0.02).add(0.007)).mul(rimward.pow2().mul(1.6).add(0.4))
      const sample = (map: TextureNode) => vec3(map.sample(imageUV.add(split)).r, map.sample(imageUV).g, map.sample(imageUV.sub(split)).b)
      const picture = sample(image).toVar('avatarPicture')
      const crystalLight = vec3(0).toVar('avatarCrystalLight')
      If(marble.greaterThan(0), () => {
        // At the climax, each ingredient pours into two spiral arms before the result crystallizes outward.
        const warp = mx_fractal_noise_float(vec3(swirlPoint.mul(1.4), clock.mul(0.9)), 3).mul(2.6)
        const stirred = swirled.add(warp).toVar('portalStirred')
        let total: Float = float(0.0001)
        let strongest: Float = float(0)
        let mixed: RGB = vec3(0)
        for (const [index, ingredient] of ingredients.entries()) {
          const arm = cos(stirred.mul(2).sub(float(Math.PI * 2 * index).div(ingredientCount)))
          const weight = exp(arm.sub(1).mul(5)).mul(step(index + 0.5, ingredientCount))
          mixed = mixed.add(sample(ingredient).mul(weight))
          total = total.add(weight)
          strongest = max(strongest, weight)
        }
        const vein = smoothstep(0.8, 0.5, strongest.div(total)).mul(marble)
        const outsideCrystal = smoothstep(crystal.sub(0.07), crystal.add(0.07), rho)
        picture.assign(mix(picture, mixed.div(total).add(swirl.mul(vein).mul(1.6)), marble.mul(outsideCrystal)))
        const crystalFront = exp(rho.sub(crystal).abs().mul(-28)).mul(marble).mul(smoothstep(1.15, 0.95, crystal))
        crystalLight.assign(rim.mul(crystalFront).mul(energy.min(1.5)).mul(2.2))
      })
      const shimmer = sin(p.x.mul(7.2).add(p.y.mul(5.4)).sub(clock.mul(5))).mul(0.2).add(sin(rho.mul(14).sub(clock.mul(7))).mul(0.08)).add(1.12)
      const framed = smoothstep(0, 0.02, imageUV.x).mul(smoothstep(1, 0.98, imageUV.x)).mul(smoothstep(0, 0.02, imageUV.y)).mul(smoothstep(1, 0.98, imageUV.y))
      const visible = smoothstep(0, 0.1, clarity).mul(framed)
      const milk = mix(swirl, vec3(1), 0.7).mul(surface.w).mul(energy.min(1.4)).mul(visible).mul(smoothstep(1.04, 0.92, rho))
      const vivid = mix(vec3(dot(picture, vec3(0.3, 0.59, 0.11))), picture, smoothstep(0, 0.3, unclear).mul(0.4).add(1)).max(0).mul(shade)
      const shown = surface.z.mul(visible).mul(smoothstep(1, 0.8, rho))
      color.assign(mix(color, vivid.mul(shimmer).add(swirl.mul(0.06)), shown).add(milk).add(crystalLight))
    })
    return color
  })()
}

/** A wave of lit pigment dots swells across a staggered print screen, then joins up into the full image. */
function halftone(bulged: Point, p: Point, clarity: Float, pixel: Float) {
  const grid = turn(p, dotAngle).mul(dotsPerRadius)
  const stagger = grid.y.floor().mod(2).mul(0.5)
  const cells = grid.add(vec2(stagger, 0))
  const center = cells.floor().add(0.5).sub(vec2(stagger, 0)).div(dotsPerRadius)
  const delay = center.x.add(center.y.mul(0.54)).mul(0.11).add(0.13).clamp(0, 0.27)
  const growth = smoothstep(0, 1, clarity.sub(delay).div(float(0.96).sub(delay)))
  const gap = cells.fract().sub(0.5).length().sub(growth.mul(0.91)).sub(growth.pow(6).mul(0.22)).add(0.13)
  const pigment = mix(bulged, turn(center, -dotAngle), growth.oneMinus().mul(0.94))
  const footprint = pixel.mul(dotsPerRadius)
  const dots = front(pigment, gap, footprint.min(0.18), 0.047, 0.57)
  // A distant portal can be smaller than the print screen’s pitch. Fade the lattice away before it aliases.
  const detail = smoothstep(0.48, 0.2, footprint)
  return vec4(mix(bulged, dots.xy, detail), mix(smoothstep(0.22, 0.7, clarity), dots.z, detail), dots.w.mul(detail).mul(smoothstep(1, 0.55, growth)))
}
/** The original vortex: an avatar twists into veins of color before it sinks. */
function vortex({clock, rho, surfacing}: AvatarSite, bulged: Point, p: Point, unclear: Float, outward: Float) {
  const stir = unclear.pow(1.3).mul(2.6).div(rho.mul(rho).add(0.08).pow(0.75)).mul(surfacing.mul(2).sub(1))
  const bend = stir.add(sin(clock.mul(1.7).add(rho.mul(5))).mul(0.06)).sub(outward.pow(3).mul(sin(clock.mul(1.3)).mul(0.08).add(0.3)))
  const turned = turn(bulged, bend)
  const ripple = vec2(sin(turned.y.mul(8).add(clock.mul(3.1))), sin(turned.x.mul(7).sub(clock.mul(2.7)))).mul(outward.pow2().mul(0.04).add(0.018))
  const still = turn(p, stir)
  const heading = still.div(max(rho, 0.001)).mul(0.6)
  const slip = mx_noise_float(vec3(heading, rho.mul(26))).mul(0.6).add(mx_noise_float(vec3(heading, rho.mul(9).add(7.3))).mul(0.4)).mul(unclear.pow(1.2)).mul(2.4)
  const pour = mx_noise_float(vec3(still.mul(2), clock.mul(0.12))).mul(0.34).add(mx_noise_float(vec3(still.mul(5), clock.mul(0.12).add(3.7))).mul(0.16)).add(0.5)
  const gap = unclear.mul(1.45).sub(0.2).sub(pour.mul(1.05))
  const soft = fwidth(gap).add(0.07)
  return {
    surface: vec4(turn(turned.add(ripple), slip), smoothstep(soft, soft.negate(), gap), bell(gap.sub(0.05), 0.08).mul(0.35)),
    shade: float(1).sub(bell(gap.add(0.1), 0.08).mul(0.3)),
  }
}
