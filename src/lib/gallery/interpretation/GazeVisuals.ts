import type {EyeArrival} from '#src/eye_arrivals/index.ts'

import {Group} from 'three/webgpu'

import CuratorEye from './CuratorEye.ts'
import eyeArrival from './eyeArrival.ts'
import GazeBeam from './GazeBeam.ts'
import LidCut from './LidCut.ts'
import PaintDroplets from './PaintDroplets.ts'
import PaintSurface from './PaintSurface.ts'
import ScanSpot from './ScanSpot.ts'

/** visuals no gaze shows right now, kept for the next */
const idle: Array<GazeVisuals> = []

/**
 * Everything the curator’s gaze draws in front of a work it interprets: the eye, its beam, the spot it lights and the painting as the eye moves it coming out of it and going back in, with what else its arrival needs, in the space of the work, its middle at the origin and its front facing +z.
 * Nothing shows until a gaze moves them, but every part draws, so visuals drawn behind the loading screen have compiled their pipelines by the first gaze. Each part has a material of its own, whose node graphs it builds as it first draws, so visuals live on once their gaze is over, for the next one to take over with everything built, see {@link take}.
 */
export default class GazeVisuals {
  /** Visuals that show no gaze right now, or new ones if every one does. */
  static take() {
    return idle.pop() ?? new GazeVisuals
  }

  readonly beam = new GazeBeam
  /** what cuts the eye to the lids the painting opens for it, where its arrival has it do so */
  readonly cut: LidCut | undefined
  /** the paint its arrival flings up, where it does */
  readonly droplets: PaintDroplets | undefined
  readonly eye = new CuratorEye
  readonly root = new Group
  readonly spot = new ScanSpot
  readonly surface = new PaintSurface

  /** Visuals with what the arrival needs, the game’s unless told. */
  constructor({lidded, splashes}: Pick<EyeArrival, 'lidded' | 'splashes'> = eyeArrival) {
    this.root.name = 'gaze'
    this.root.add(this.spot, this.surface, this.beam, this.eye)
    if (splashes) {
      this.droplets = new PaintDroplets
      this.root.add(this.droplets)
    }
    if (lidded) {
      this.cut = new LidCut(this.eye)
    }
    this.reset()
  }

  dispose() {
    this.eye.dispose()
    this.beam.dispose()
    this.droplets?.dispose()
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
    this.cut?.rest()
    this.droplets?.rest()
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
