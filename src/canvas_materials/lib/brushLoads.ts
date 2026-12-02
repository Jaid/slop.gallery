import type {CanvasSurface} from './canvasSurface.ts'
import type {Node} from 'three/webgpu'

import {luminance, mx_cell_noise_vec3, mx_noise_float, vec2} from 'three/tsl'

import pigmentPatch from './pigmentPatch.ts'

/** A wandering row of deposits, in spacings: no straight lines of brush marks even in flat ink. */
const bend = (x: Node<'float'>) => x.mul(0.31).sin().mul(0.82).add(x.mul(0.79).sin().mul(0.21))

/** Four loads of paint in back-to-front order. Each bent row has its own pitch and origin. In its coordinates the centers stray ≤ ⅛ of a spacing per axis; keep a mark within ⅞ of a spacing of its center and no other site can paint here. */
export default function brushLoads(surface: CanvasSurface, spacing: number, scale: number) {
  const pos = surface.position.div(spacing)
  const v = pos.y.add(bend(pos.x))
  const pitch = spacing * scale // physical spacing on the work
  const patch = pigmentPatch(surface, pitch * 0.28)
  return [0, 1].flatMap(dy => {
    const row = v.floor().add(dy)
    const course = mx_cell_noise_vec3(vec2(61, row))
    const stride = course.x.mul(0.58).add(0.74)
    const u = pos.x.div(stride).add(course.y)
    return [0, 1].map(dx => {
      const site = vec2(u.floor().add(dx), row)
      const seed = mx_cell_noise_vec3(site)
      const center = site.add(seed.xy.sub(0.5).mul(0.25))
      const local = vec2(u, v).sub(center)
      // Undo the layout to pick up paint at the actual center on the image, not at a different texel in each part of the mark.
      const x = center.x.sub(course.y).mul(stride)
      const lift = bend(x)
      const offset = vec2(x, center.y.sub(lift)).sub(pos).mul(pitch)
      const pigment = patch.offset(offset)
      const stepX = stride.mul(0.28)
      const east = patch.offset(offset.add(vec2(stepX, lift.sub(bend(x.add(stepX)))).mul(pitch)))
      const north = patch.offset(offset.add(vec2(0, pitch * 0.28)))
      const tone = luminance(pigment).sqrt()
      // In flat color, follow the sweep of the hand. Near an edge, draw along the contour instead of pulling the background across the subject. Choose the tangent closest to the gesture, so their sum never vanishes.
      const angle = mx_noise_float(site.mul(0.23)).mul(2.6).add(seed.z.mul(2.3))
      const gesture = vec2(angle.cos(), angle.sin())
      const tangent = vec2(tone.sub(luminance(north).sqrt()), luminance(east).sqrt().sub(tone))
      const direction = gesture.add(tangent.mul(tangent.dot(gesture).lessThan(0).select(-18, 18))).normalize()
      return {
        point: vec2(local.dot(direction), local.dot(vec2(direction.y.negate(), direction.x))),
        pigment,
        seed,
        tone,
      }
    })
  })
}
