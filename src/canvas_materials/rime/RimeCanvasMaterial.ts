import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import CanvasMaterial from '../base/CanvasMaterial.ts'
import {fades, millimeters} from '../lib/influence.ts'
import paintRime, {facetPitch, fernPitches} from './paintRime.ts'

/** The Frost Orb’s: a print behind a frozen window, ferns of ice growing in from its edges and closing up into a crust of rime along them, under a glaze of clear ice. The frost reaches in by a share of the work’s shorter side, so every work freezes over alike, furthest in the corners. */
export default class RimeCanvasMaterial extends CanvasMaterial {
  override readonly description = 'Window rime: feathery ferns of ice grow in from the edges and close up into a glittering crust of rime, under a glaze of clear ice that tints the print a cold blue.'
  /** how thick the ferns and the rime grow, from bare glaze at 0 to their full white at 1 */
  readonly frost = 0.9
  /** how far the frost reaches in from the edges, as a share of the work’s shorter side, at most 35 cm */
  readonly reach = 0.26
  override readonly strength = 0.7
  override readonly title = 'Window rime'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: `ferns ${fernPitches.map(pitch => millimeters(this.scale * pitch)).join(', ')} apart are drawn no thinner than a pixel but no brighter over it than they are wide, settling into pale plumes from afar; the frost’s facets fade into a rougher crust at ${fades(facetPitch, this.scale)}`,
      },
      {
        base: 'light',
        description: 'frost facets that each tilt their own way and glitter, frosty sheen, under a glossy, slightly uneven clearcoat of ice that thins where the frost is thick',
      },
      {
        base: 'texture',
        description: 'RGB tinted cold blue; luminance: the frost is whitest over light paint',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, surface: CanvasSurface) {
    paintRime(material, surface, {
      frost: this.frost,
      reach: this.reach,
      scale: this.scale,
    })
  }
}
