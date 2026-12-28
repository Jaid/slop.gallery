import type {TrailDesign} from '#src/lib/gallery/fusion/trails/choice.ts'
import type {Writer} from '#src/lib/gallery/fusion/trails/Trace.ts'
import type {TrailSource} from './captureTrail.ts'
import type {PortalShot} from './portalScene.ts'

import {Box3, PerspectiveCamera, Quaternion, Scene, Sphere, Vector3} from 'three/webgpu'

import ClassicFrame from '#src/frames/classic/ClassicFrame.ts'
import {portraitGripVolume} from '#src/lib/gallery/fusion/grip.ts'
import {satellitePhase} from '#src/lib/gallery/fusion/orbit.ts'
import {satelliteSize} from '#src/lib/gallery/fusion/portalFrame.ts'
import {fusionTimingFor} from '#src/lib/gallery/fusion/timing.ts'
import {designs} from '#src/lib/gallery/fusion/trails/designs.ts'
import Ink from '#src/lib/gallery/fusion/trails/Ink.ts'
import {trailWindow} from '#src/lib/gallery/fusion/trails/Trace.ts'
import {orbRadius} from '#src/orbs/index.ts'

import {portalInterval, prepareLights, wall} from './portalScene.ts'

export type TrailFrame = PortalShot & {
  ingredients: number
  source: TrailSource
  trail: TrailDesign
}

const frame = new ClassicFrame
const orb = new Sphere(new Vector3, orbRadius)
/** Keep the same view and clock when isolating either writer. The work’s stroke bends with the room as it is laid, the glass orb’s does not. */
export function trailScene(input: TrailFrame) {
  const {age, ingredients, source, strength, trail} = input
  const timing = fusionTimingFor(ingredients)
  const scene = new Scene
  const {portal, advance: tick} = portalInterval(scene, input, timing, trailWindow(timing))
  // Ink is already in world space, whereas the portal’s quads are local to its center.
  portal?.position.fromArray(wall.center)
  const indices = source === 'both' ? [0, 1] : [source === 'work' ? 0 : 1]
  const strokes = indices.map(index => {
    const ink = new Ink(trail, index)
    designs[trail](ink)
    ink.uniforms.rim.value.set(input.palette.rim)
    ink.uniforms.swirl.value.set(input.palette.swirl)
    prepareLights(ink)
    scene.add(ink)
    return {
      ink,
      held: writer(index),
    }
  })
  const advance = (seconds: number) => {
    const {elapsed} = tick(seconds)
    for (const {ink, held} of strokes) {
      ink.update(held, wall, timing, elapsed)
      ink.energy.value *= strength
    }
  }
  advance(age)
  const camera = new PerspectiveCamera(40, 1, 0.01, 30)
  camera.position.fromArray(wall.center)
  // Look down the inclined orbit slightly to separate the two wakes from the disc.
  // Far enough out for the whole flight and the widest marks along it.
  const distance = 2.6 / Math.tan(camera.fov * Math.PI / 360)
  const elevation = Math.PI / 9
  camera.position.y += distance * Math.sin(elevation)
  camera.position.z += distance * Math.cos(elevation)
  camera.lookAt(...wall.center)
  return {
    advance,
    camera,
    dispose: () => {
      for (const {ink} of strokes) {
        ink.dispose()
      }
      portal?.dispose()
    },
    portal,
    scene,
    strokes,
  }
}

/** A neutral square work and the glass orb that struck it. Trace needs only their orbits and grip centers, never the objects themselves. */
function writer(index: number): Writer {
  const glass = index === 1
  const side = 1.2
  return {
    orbit: {
      index,
      glass,
      phase: satellitePhase(index),
      scale: glass ? 1 : Math.min(1, satelliteSize / (side + 2 * frame.reach)),
      start: {
        position: new Vector3(0, wall.center[1], glass ? frame.front + orbRadius : 0),
        quaternion: new Quaternion,
      },
    },
    // The paint is recessed. The glass ball’s grip is exactly at its origin, whatever its spin.
    volume: glass ? {box: orb.getBoundingBox(new Box3)} : portraitGripVolume(side, side, frame),
  }
}
