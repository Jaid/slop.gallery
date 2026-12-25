import type CarvedMesh from '../lib/CarvedMesh.ts'

import Whale from './Whale.ts'

/** Asleep against her throat, held by one flipper, which also covers the fin on its back. */
export default class Calf extends Whale {
  constructor(mesh: CarvedMesh) {
    super(mesh, {
      spine: [[0.36, 3.42, 0.6], [0.2, 3.1, 0.7], [-0.02, 2.76, 0.72], [-0.2, 2.36, 0.72], [-0.3, 1.98, 0.7], [-0.26, 1.68, 0.78], [-0.1, 1.5, 0.94]],
      back: [[-0.85, 0.5, 0.5], [-0.85, 0.35, 0.6], [-0.75, 0.2, 0.75], [-0.5, 0, 1], [-0.25, 0.1, 1], [-0.1, 0.4, 1], [0, 0.8, 0.8]],
    }, {
      rows: [0, 0.006, 0.02, 0.045, 0.075, 0.11, 0.145, 0.18, 0.21, 0.24, 0.27, 0.31, 0.35, 0.4, 0.45, 0.5, 0.555, 0.615, 0.67, 0.72, 0.77, 0.82, 0.87, 0.92, 0.96, 1],
      pleats: 8,
      pleatSteps: 2,
      upper: [0, 0.24, 0.47, 0.68, 0.86, 0.96, 1],
      lip: [0, 0.3, 1],
    })
  }

  override apply() {
    this.body()
    this.shutEye(1, 16)
    this.shutEye(-1, 12)
    this.blowhole(8)
    this.knobs(Whale.jaws(5, 0.0078), 6)
    this.knobs([[0.035, 0, 0.009], [0.08, 0, 0.0085], [0.125, 0, 0.0075]], 6)
    // One flipper rests on her, the other one holds on to her across the pleats. Its shoulder is where the flank comes clear of her throat.
    this.flipper({
      flank: 1,
      course: [[0.24, 2.58, 0.96], [0.42, 2.4, 0.78], [0.5, 2.16, 0.62]],
      leading: [[0.3, 1, 0.2], [0.6, 0.8, 0.2], [0.8, 0.4, 0.2], [1, 0.2, 0]],
      breadth: 1.1,
    }, 10, 2)
    this.flipper({
      flank: -1,
      course: [[-0.35, 2.85, 0.6], [-0.49, 2.58, 0.48], [-0.58, 2.35, 0.41]],
      leading: [[0.3, 1, 0], [-0.3, 1, -0.1], [-0.8, 0.6, -0.4], [-0.9, 0.2, -0.7]],
      breadth: 1.1,
      shoulder: 74,
    }, 10, 2)
    this.flukes({
      curl: [0.04, 0.04],
      tear: 0.35,
    }, 11, 10)
  }
}
