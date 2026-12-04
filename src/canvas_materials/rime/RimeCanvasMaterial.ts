import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import CanvasMaterial from '../base/CanvasMaterial.ts'
import {fades, millimeters} from '../lib/influence.ts'
import paintRime, {grainPitch, reach} from './paintRime.ts'

/** The Frost Orb’s print: window rime that branches inward from its edges and glassy ice grains that flash over existing snow. */
export default class RimeCanvasMaterial extends CanvasMaterial {
  /** how densely feathers and granular ice cover the print */
  readonly density = 0.82
  override readonly description = 'Window rime: branching ice feathers grow in from a work’s edges under a cold glassy glaze, with granular ice glittering where the picture is snowy.'
  /** how strongly granular ice and feathers take narrow, clearcoat flashes */
  readonly sparkle = 0.8
  override readonly strength = 0.78
  override readonly title = 'Window rime'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: `ice feathers with barbs ${millimeters(grainPitch)} apart and granular crystals ${millimeters(grainPitch)} across fade out at ${fades(grainPitch, 1)}`,
      },
      {
        base: 'light',
        description: `glass-clear ice facets mirror the room in narrow flashes; the frozen edge glaze, reaching up to ${millimeters(reach)}, is rougher and milkier than them`,
      },
      {
        base: 'texture',
        description: 'RGB cools beneath the rime; luminance: bright snow receives more granular ice glitter than darker paint',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, surface: CanvasSurface) {
    paintRime(material, surface, {
      density: this.density,
      sparkle: this.sparkle,
    })
  }
}
