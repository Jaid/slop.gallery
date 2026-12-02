import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import CanvasMaterial from '../base/CanvasMaterial.ts'
import {fades, millimeters} from '../lib/influence.ts'
import paintCobweb, {beadRadius, crazePitch, radials, threadHalfWidth} from './paintCobweb.ts'

/** The Halloween Orb’s: a print dressed up for the night, cobwebs spun out of its corners and beaded with dew, over a glossy honey-tinged lacquer that crazed a little with age. */
export default class CobwebCanvasMaterial extends CanvasMaterial {
  override readonly description = 'Cobweb lacquer: dewy cobwebs spun out of the corners, their silk shining along its threads, over a glossy honey-tinged lacquer that crazed a little with age.'
  /** how many dew beads hang on the threads, from none at 0 to one in every other place a bead could hang at 1 */
  readonly dew = 0.5
  /** how far the largest web reaches out of its corner, as a share of the work’s shorter side, at most 60 cm */
  readonly reach = 0.42
  /** how thick the silk is against what it was made with */
  readonly silk = 1
  override readonly strength = 0.75
  override readonly title = 'Cobweb lacquer'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: `silk ${millimeters(this.silk * threadHalfWidth * 2)} thick is drawn no thinner than a pixel but no brighter over it than it is wide, so a web settles into a faint veil from afar; dew beads up to ${millimeters(beadRadius * 2)} across fade out at ${fades(beadRadius * 2, 1)}, the lacquer’s crazing at ${fades(crazePitch * 0.05, 1)}`,
      },
      {
        base: 'light',
        description: `webs of ${radials} radial threads and sagging rings, each thread rounded so it shines along its length, with silky sheen; dew beads mirror the lamps; glossy crazed clearcoat between`,
      },
      {
        base: 'texture',
        description: `RGB under a honey-tinged lacquer; luminance: the silk shows a little darker over light paint; the webs reach up to ${Math.round(this.reach * 100)}% of the work’s shorter side out of some of its corners, picked by its size`,
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, surface: CanvasSurface) {
    paintCobweb(material, surface, {
      dew: this.dew,
      reach: this.reach,
      silk: this.silk,
    })
  }
}
