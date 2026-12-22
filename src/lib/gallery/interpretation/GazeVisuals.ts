import {Group} from 'three/webgpu'

import CuratorEye from './CuratorEye.ts'
import GazeBeam from './GazeBeam.ts'
import LidCut from './LidCut.ts'
import PaintDroplets from './PaintDroplets.ts'
import PaintSurface from './PaintSurface.ts'
import ScanSpot from './ScanSpot.ts'

/** visuals no gaze shows right now, kept for the next */
const idle: Array<GazeVisuals> = []

/**
 * Everything the curator’s gaze draws in front of a work it interprets: the eye, its beam, the spot it lights and the painting as the eye moves it coming out of it and going back in, with what else any arrival moves, in the space of the work, its middle at the origin and its front facing +z.
 * Nothing shows until a gaze moves them, but every part draws, so visuals drawn behind the loading screen have compiled their pipelines by the first gaze. Each part has a material of its own, whose node graphs it builds as it first draws, so visuals live on once their gaze is over, for the next one to take over with everything built, see {@link take}.
 */
export default class GazeVisuals {
  /** Visuals that show no gaze right now, or new ones if every one does. */
  static take() {
    return idle.pop() ?? new GazeVisuals
  }

  readonly beam = new GazeBeam
  readonly eye = new CuratorEye
  /** what cuts the eye to the lids an arrival has the painting open for it */
  readonly cut = new LidCut(this.eye)
  /** the paint an arrival flings up */
  readonly droplets = new PaintDroplets
  readonly root = new Group
  readonly spot = new ScanSpot
  readonly surface = new PaintSurface

  constructor() {
    this.root.name = 'gaze'
    this.root.add(this.spot, this.surface, this.droplets, this.beam, this.eye)
    this.reset()
  }

  dispose() {
    this.eye.dispose()
    this.beam.dispose()
    this.droplets.dispose()
    this.spot.dispose()
    this.surface.dispose()
  }

  /** Keeps the visuals for the next gaze, showing nothing, once they are out of the scene. */
  release() {
    this.reset()
    this.settle()
    if (!idle.includes(this)) {
      idle.push(this)
    }
  }

  /** Leaves the painting still and the eye whole, which draws nothing of what moves them. */
  settle() {
    this.cut.rest()
    this.droplets.rest()
    this.surface.rest()
  }

  /** Shows nothing, which every part still draws. */
  private reset() {
    this.eye.scale.setScalar(0)
    this.eye.uniforms.power.value = 0
    this.beam.uniforms.energy.value = 0
    this.spot.uniforms.reveal.value = 0
    this.spot.uniforms.spot.value.set(0, 0, 0, 0)
    for (const spot of this.spot.trail) {
      spot.set(0, 0, 0, 0)
    }
    this.spot.show()
  }
}
