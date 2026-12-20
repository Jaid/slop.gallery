import type {InhalationId} from '#src/inhalations/choice.ts'
import type {PortalShot} from './portalScene.ts'

import {PerspectiveCamera, Scene} from 'three/webgpu'

import {inhalations} from '#src/inhalations/index.ts'
import {scoreWindow} from '#src/lib/audio/inhalation/choice.ts'
import {updateInhalation} from '#src/lib/gallery/fusion/charge.ts'
import {portalEnvelope} from '#src/lib/gallery/fusion/envelope.ts'
import feel from '#src/lib/gallery/fusion/feel.ts'
import {portalFrame} from '#src/lib/gallery/fusion/portalFrame.ts'
import {fusionTimingFor} from '#src/lib/gallery/fusion/timing.ts'

import {addLight, barePortal} from './portalScene.ts'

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
  tesseract: 1.64,
  seraph: 1.46,
  collider: 2.06,
  rupture: 1.8,
}
/** A wall facing the camera, with enough room for the floor, wall and ceiling uniforms but no surfaces to draw. */
const wall = portalFrame({
  position: [0, 1.8, 0],
  rotation: 0,
}, {
  floor: 0,
  ceiling: 3.6,
  room: 6,
  sides: [4, 4],
})

/** The actual fusion interval from the burst through Vacuum’s snap to the first introduction, without the separate shockwave, sparks or ingredients. */
export function inhalationScene({age, ingredients, inhalation, life, palette, portalOpacity, strength}: InhalationFrame) {
  const timing = fusionTimingFor(ingredients)
  const {start, end} = scoreWindow(timing)
  const scene = new Scene
  const Effect = inhalations[inhalation]
  const stream = new Effect
  stream.place(wall)
  stream.paint(palette.swirl)
  addLight(stream.material)
  scene.add(stream)
  const portal = portalOpacity > 0 ? barePortal(palette) : undefined
  const envelopeAt = (elapsed: number) => portalEnvelope(elapsed, undefined, undefined, timing, 0)
  // PortalShow integrates the vortex’s spin from the start of the fusion. Sample it once at 60 Hz so seeking and changing the export frame rate preserve its phase.
  const phases = [0]
  if (portal) {
    scene.add(portal)
    for (let index = 1; index <= Math.ceil(end * 60); index++) {
      phases.push(phases[index - 1] + envelopeAt(index / 60).spin / 60)
    }
  }
  const advance = (seconds: number) => {
    const elapsed = start + (end - start) * (seconds / life)
    const envelope = envelopeAt(elapsed)
    const radius = wall.radius * feel.size * envelope.size
    updateInhalation(stream, elapsed, timing, radius, envelope.charge, strength)
    if (portal) {
      portal.setDisc(radius)
      const {uniforms} = portal
      uniforms.clock.value = elapsed
      uniforms.energy.value = envelope.energy
      uniforms.flare.value = envelope.flare ?? 0
      uniforms.flash.value = envelope.flash
      const index = Math.floor(elapsed * 60)
      uniforms.phase.value = phases[index] + envelope.spin * (elapsed - index / 60) + (envelope.whipped ?? 0)
    }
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
