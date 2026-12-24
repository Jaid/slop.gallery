import type {InhalationId} from '#src/inhalations/choice.ts'
import type {PortalShot} from './portalScene.ts'

import {PerspectiveCamera, Scene} from 'three/webgpu'

import InhalationLayer from '#src/inhalations/base/InhalationLayer.ts'
import {inhalations} from '#src/inhalations/index.ts'
import {scoreWindow} from '#src/lib/audio/inhalation/choice.ts'
import {updateInhalation} from '#src/lib/gallery/fusion/charge.ts'
import {fusionTimingFor} from '#src/lib/gallery/fusion/timing.ts'

import {addLight, portalInterval, wall} from './portalScene.ts'

export type InhalationFrame = PortalShot & {
  ingredients: number
  inhalation: InhalationId
}

// Half-width at the ember in meters. Fit the whole motion, including the eddies on the floor and the nearest streaks coming out of the wall.
const spans: Record<InhalationId, number> = {
  wellspring: 1.94,
  astrolabe: 1.94,
  starfall: 2.9,
  stormcall: 2.75,
  slipstream: 4.1,
  rupture: 1.8,
  attractor: 1.3,
  andromeda: 1.55,
  roche: 1.55,
  fission: 1.6,
}
/** The actual fusion interval from the burst through Vacuum’s snap to the first introduction, without the separate shockwave, sparks or ingredients. */
export function inhalationScene(input: InhalationFrame) {
  const {age, ingredients, inhalation, palette, strength} = input
  const timing = fusionTimingFor(ingredients)
  const scene = new Scene
  const Effect = inhalations[inhalation]
  const stream = new Effect
  stream.place(wall)
  stream.paint(palette.swirl)
  stream.traverse(layer => layer instanceof InhalationLayer && addLight(layer.material))
  scene.add(stream)
  const {portal, advance: tick} = portalInterval(scene, input, timing, scoreWindow(timing))
  const advance = (seconds: number) => {
    const {elapsed, radius, charge} = tick(seconds)
    updateInhalation(stream, elapsed, timing, radius, charge, strength)
  }
  advance(age)
  const camera = new PerspectiveCamera(40, 1, 0.01, 30)
  camera.position.z = spans[inhalation] / Math.tan(camera.fov * Math.PI / 360)
  // Look down slightly to separate Wellspring’s eight eddies and fit the whole column of spray.
  if (inhalation === 'wellspring') {
    camera.position.y = 0.62
    camera.lookAt(0, -0.91, 0)
  }
  return {
    advance,
    camera,
    dispose: () => {
      stream.dispose()
      portal?.dispose()
    },
    portal,
    scene,
    stream,
  }
}
