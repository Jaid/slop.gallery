import type {OrbitRocking, OrbitSettings} from '#src/lib/camera/OrbitInspection.ts'
import type {Portrait, Vec3} from './types.ts'

import {degreesToRadians} from 'math'

import {portraitFrame} from '#src/frames/index.ts'

import {portraitLabelLayout} from './portraitLabel.ts'

/** the field of view V views a portrait at, in degrees, narrower than the inspection’s own */
export const portraitFov = 40

/** how the view of a portrait rocks while the player holds Space, so its canvas and frame catch the light from one angle after another: 40° either way and 10° up and down, a loop every 12 s at speed 1 */
export const portraitRocking: OrbitRocking = {
  nod: degreesToRadians(10),
  pace: Math.PI / 12,
  sway: degreesToRadians(40),
}

/**
 * Orbiting a hung portrait starts straight in front of it, its image filling the view at {@link portraitFov} as far as its frame leaves it in sight, so none of the frame shows along the view’s tighter sides. Inspecting the
 * name plate frames the portrait and its plate together, with room around both. Either view can rock ({@link portraitRocking}). The orbit stays in front
 * of the wall.
 */
export default function portraitOrbit(portrait: Portrait, label: boolean, aspect: number): {
  center: Vec3
  orbit: OrbitSettings
} {
  const layout = portraitLabelLayout(portrait.width, portrait.height, portrait.labelAbove)
  const bottom = label ? Math.min(-portrait.height / 2, layout.bottom) : -portrait.height / 2
  const top = label ? Math.max(portrait.height / 2, layout.top) : portrait.height / 2
  const normal: Vec3 = [Math.sin(portrait.rotation), 0, Math.cos(portrait.rotation)]
  const frame = portraitFrame(portrait.frame)
  const distance = label ? Math.max(top - bottom + 0.4, portrait.width / aspect) / (2 * Math.tan(portraitFov * Math.PI / 360)) * 1.14 : frame.viewingDistance(portrait.width, portrait.height, aspect, portraitFov)
  const {imageDepth} = frame
  return {
    // Measured from the image, not the frame’s middle behind it, which would crop the image’s edges.
    center: [portrait.position[0] + normal[0] * imageDepth, portrait.position[1] + (top + bottom) / 2, portrait.position[2] + normal[2] * imageDepth],
    orbit: {
      radius: Math.hypot(portrait.width, top - bottom) / 2,
      // The wall around the artwork stays sharp.
      blur: 0,
      distance,
      facing: normal,
      fov: portraitFov,
      yawLimit: 1.2,
      pitchLimit: 0.9,
      rocking: portraitRocking,
    },
  }
}
