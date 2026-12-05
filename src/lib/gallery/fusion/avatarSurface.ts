import type {Node} from 'three/webgpu'

import {cos, exp, float, fwidth, hash, If, mix, mx_noise_float, rotate, sin, smoothstep, step, vec2, vec3} from 'three/tsl'

import {avatarTransitions} from './avatarTransitions.ts'

type Float = Node<'float'>
type Point = Node<'vec2'>
type Light = Node<'vec3'>
type Avatar = {
  angle: Float
  clarity: Float
  clock: Float
  hidden: Float
  pixel: Float
  point: Point
  radius: Float
  rim: Light
  surfacing: Float
  swirl: Light
}
type Surface = {
  light: Light
  point: Point
  reveal: Float
  shade: Float
  /** angular slip of the image behind the lens, in radians */
  slip?: Float
}

/** Rotation of a 2D disc coordinate. */
const turn = (point: Point, angle: Float | number) => rotate(point, angle) as unknown as Point
/** A bright line with a soft falloff on either side of the edge. */
const glint = (edge: Float, width: number) => exp(edge.div(width).pow2().negate())
/** Antialiased coverage on the positive side of an edge. */
const cover = (edge: Float, pixel: Float) => smoothstep(pixel.negate(), pixel, edge)
/** Keeps moving accents out of the bare vortex and the settled picture. */
const moving = (clarity: Float, hidden: Float) => smoothstep(0, 0.13, clarity).mul(smoothstep(0, 0.21, hidden))
/** Evaluates only the selected motif, uniform across the disc. */
export default function avatarSurface(avatar: Omit<Avatar, 'pixel'>, style: Node<'int'>): Required<Surface> {
  const input = {
    ...avatar,
    // Get the footprint from the continuous disc coordinates, not a discontinuous seam or cell edge.
    pixel: fwidth(avatar.point.x).max(fwidth(avatar.point.y)).clamp(0.001, 0.05).toVar(),
  }
  const point = avatar.point.toVar()
  const slip = float(0).toVar()
  const reveal = float(1).toVar()
  const light = vec3(0).toVar()
  const shade = float(1).toVar()
  const lay = (surface: Surface) => {
    point.assign(surface.point)
    reveal.assign(surface.reveal)
    light.assign(surface.light)
    shade.assign(surface.shade)
    if (surface.slip) {
      slip.assign(surface.slip)
    }
  }
  If(style.equal(avatarTransitions.iris), () => lay(iris(input)))
    .ElseIf(style.equal(avatarTransitions.shards), () => lay(shards(input)))
    .ElseIf(style.equal(avatarTransitions.loom), () => lay(loom(input)))
    .Else(() => lay(vortex(input)))
  return {
    point,
    slip,
    reveal,
    light,
    shade,
  }
}
/** The original motif: stir the image into drops, winding the drops into finer and finer rings. */
function vortex({point, radius, hidden, surfacing, clock, swirl}: Avatar): Surface {
  const stir = hidden.pow(1.3).mul(2.6).div(radius.pow2().add(0.08).pow(0.75)).mul(surfacing.mul(2).sub(1))
  const still = turn(point, stir).toVar()
  const heading = still.div(radius.max(0.001)).mul(0.6)
  const slip = mx_noise_float(vec3(heading, radius.mul(26))).mul(0.6).add(mx_noise_float(vec3(heading, radius.mul(9).add(7.3))).mul(0.4)).mul(hidden.pow(1.2)).mul(2.4)
  const pour = mx_noise_float(vec3(still.mul(2), clock.mul(0.12))).mul(0.34).add(mx_noise_float(vec3(still.mul(5), clock.mul(0.12).add(3.7))).mul(0.16)).add(0.5)
  const gap = hidden.mul(1.45).sub(0.2).sub(pour.mul(1.05)).toVar()
  // Veins too fine to tell apart blend.
  return {
    point: still,
    reveal: cover(gap.negate(), fwidth(gap).add(0.07)),
    light: mix(swirl, vec3(1), 0.7).mul(glint(gap.sub(0.05), 0.08)).mul(0.35),
    shade: float(1).sub(glint(gap.add(0.1), 0.08).mul(0.3)),
    slip,
  }
}
/** A seven-bladed lens opens with a turn, revealing the portrait through a scalloped opening edged in fire. */
function iris({point, radius, angle, pixel, clarity, hidden, rim, swirl}: Avatar): Surface {
  const blade = angle.mul(7).sub(radius.mul(12)).add(hidden.mul(5)).toVar()
  const activity = moving(clarity, hidden).toVar()
  const scallop = cos(blade).add(sin(blade.mul(2)).mul(0.28)).mul(activity).mul(0.15)
  const lip = radius.sub(clarity.mul(1.34).sub(0.13)).add(scallop).toVar()
  // Engraved arcs trail behind the hot bevel. Light rakes across the curled faces rather than tracing them uniformly.
  const raking = cos(angle.sub(0.8)).mul(0.23).add(0.77)
  const arcs = glint(sin(blade.mul(0.5)), 0.15).mul(smoothstep(0, 0.04, lip)).mul(exp(lip.max(0).mul(-4.5)))
  const fire = glint(lip, 0.026).mul(0.78).add(glint(lip.sub(0.043), 0.085).mul(0.24)).mul(raking)
  return {
    point: point.mul(float(1).sub(hidden.mul(0.24))),
    reveal: cover(lip.negate(), pixel).mul(smoothstep(0, 0.12, clarity)),
    light: rim.mul(fire).add(swirl.mul(arcs).mul(raking).mul(0.84)).mul(activity),
    shade: float(1).sub(glint(lip.add(0.04), 0.08).mul(0.22).mul(activity)),
  }
}
/** Stained glass: prismatic fragments revolve into place and fuse along their edges. */
function shards({point, pixel, clarity, hidden, rim, swirl}: Avatar): Surface {
  const angle = hidden.mul(-0.71).add(0.29).toVar()
  const density = 2.65
  const height = Math.sqrt(3) / 2
  const origin = vec2(0.46, 0.39)
  // An oblique grid split along alternating diagonals gives the glass a mix of squat and long facets.
  const grid = turn(point, angle).mul(density).toVar()
  const gridY = grid.y.div(height)
  const warp = vec2(sin(grid.y.mul(1.43).add(0.5)), sin(grid.x.mul(1.16))).mul(0.16).toVar()
  const lattice = vec2(grid.x.sub(gridY.mul(0.5)), gridY).add(origin).add(warp).toVar()
  const tile = lattice.floor().toVar()
  const seed = tile.y.add(32).mul(71).add(tile.x.add(32)).toVar()
  const local = lattice.fract().toVar()
  const reverse = step(0.48, hash(seed)).toVar()
  const cell = vec2(mix(local.x, float(1).sub(local.x), reverse), local.y).toVar()
  const flipped = step(1, cell.x.add(cell.y)).toVar()
  const face = mix(cell, vec2(1).sub(cell), flipped)
  const random = hash(seed.mul(2).add(flipped).add(4096)).toVar()
  const delay = tile.add(0.5).sub(origin).length().mul(0.084).min(0.25).add(random.mul(0.26))
  const joined = smoothstep(0, 1, clarity.mul(1.54).sub(delay)).toVar()
  const welded = smoothstep(0.63, 0.91, clarity).toVar()
  // A different anchor on each face staggers the growth; undo it and refract across the tilted facet to read its image.
  const anchor = vec2(random.mul(0.38).add(0.15), flipped.mul(0.1).add(0.24))
  const fragment = face.sub(anchor.mul(float(1).sub(joined))).toVar()
  const edge = fragment.x.min(fragment.y).min(joined.sub(fragment.x.add(fragment.y))).toVar()
  const facePoint = fragment.div(joined.max(0.1)).clamp(-0.26, 1.26).toVar()
  const tilt = random.sub(0.5).mul(float(1).sub(joined))
  const refracted = facePoint.add(vec2(facePoint.y.sub(0.5).add(0.23), facePoint.x.sub(0.5).sub(0.18)).mul(tilt))
  const restored = mix(refracted, vec2(1).sub(refracted), flipped).toVar()
  const beneath = tile.add(vec2(mix(restored.x, float(1).sub(restored.x), reverse), restored.y)).sub(origin).sub(warp).toVar()
  const picture = turn(vec2(beneath.x.add(beneath.y.mul(0.5)), beneath.y.mul(height)).div(density), angle.negate())
  const born = smoothstep(0.012, 0.22, joined)
  const fitted = welded.max(smoothstep(0.88, 1, joined))
  const bevel = glint(edge, 0.041).mul(born).mul(float(1).sub(welded)).mul(random.mul(0.34).add(0.32))
  const prism = mix(swirl.mul(1.4).add(vec3(0.04, 0.34, 0.54)), rim, random.pow2())
  const facet = mix(random.mul(0.65).add(facePoint.y.mul(0.29)).add(0.43), float(1), joined)
  return {
    point: mix(picture, point, welded),
    reveal: mix(cover(edge, pixel.mul(density)).mul(born), float(1), fitted),
    light: prism.mul(bevel),
    shade: mix(facet, float(1), welded),
  }
}
/** A loom pulls the picture in on alternating silk ribbons, with glowing selvedges and curled leading edges. */
function loom({point, pixel, clarity, hidden, rim, swirl}: Avatar): Surface {
  const tilt = 0.32
  const bias = turn(point, tilt).toVar()
  const bow = sin(bias.x.mul(4.3).add(hidden.mul(2)).add(bias.y.mul(1.8))).mul(hidden).mul(0.21)
  const silk = bias.y.add(bow).toVar()
  const lanes = 3.9
  const ribbon = silk.mul(lanes).add(0.5).toVar()
  const side = cos(ribbon.floor().mul(Math.PI))
  const cross = ribbon.fract().sub(0.5).toVar()
  const along = bias.x.mul(side)
  const curl = sin(cross.mul(5.3)).mul(0.18).mul(hidden).add(sin(ribbon.floor().mul(2.4)).mul(0.085))
  const head = clarity.mul(2.7).sub(1.28).sub(along).sub(curl).toVar()
  const hem = float(0.5).sub(cross.abs()).sub(hidden.mul(0.19)).toVar()
  const length = cover(head, pixel)
  const woven = smoothstep(0.59, 0.92, clarity).toVar()
  const width = mix(cover(hem, pixel.mul(lanes)), float(1), woven)
  // The rolled tips draw in the image, with a displacement along the grain of the silk.
  const feed = hidden.mul(glint(head, 0.16).mul(0.19).add(0.34)).mul(side)
  const image = point.add(turn(vec2(feed, bow.mul(0.47)), -tilt).mul(float(1).sub(woven)))
  // A broad satin highlight and fine threads follow the curled tips, leaving the finished image clean.
  const folds = glint(cross.add(sin(along.mul(2.8)).mul(0.15)), 0.24).mul(0.28)
  const fibers = cos(silk.mul(91).add(along.mul(7))).mul(0.5).add(0.5).pow(3).mul(float(1).sub(smoothstep(0.011, 0.028, pixel)))
  const satin = folds.add(fibers.mul(0.06)).mul(glint(head.sub(0.2), 0.39)).mul(length).mul(width)
  const selvedge = glint(hem, 0.049).mul(length).mul(exp(head.max(0).mul(-3.2))).mul(0.26)
  const shine = glint(head, 0.052).mul(width).mul(0.55).add(satin).add(selvedge)
  const dye = mix(swirl.add(vec3(0.04, 0.45, 0.61)), rim, side.mul(0.36).add(0.42))
  return {
    point: image,
    reveal: length.mul(width),
    light: dye.mul(shine).mul(moving(clarity, hidden)).mul(float(1).sub(woven)),
    shade: float(1).sub(cross.abs().mul(hidden).mul(float(1).sub(woven)).mul(0.68)),
  }
}
