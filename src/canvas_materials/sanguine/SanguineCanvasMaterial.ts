import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import CanvasMaterial from '../base/CanvasMaterial.ts'
import {fades, millimeters} from '../lib/influence.ts'
import paintSanguine, {dripPitches, fleckRadius, roundingSize} from './paintSanguine.ts'

/** The Horror Orb’s: fresh blood soaked down from the top of the print, running down it in drips that gather into beads, spattered over it and smeared into rust-brown stains. */
export default class SanguineCanvasMaterial extends CanvasMaterial {
  override readonly description = 'Fresh blood: soaked down from the top edge, running down the print in glossy drips that gather into beads at their ends, spattered over it, older smears dried to rust.'
  /** how far the longest drips run down, as a share of the work’s height, at most 45 cm */
  readonly run = 0.62
  /** how much spatter flecks the work, from none at 0 to a fleck in most places one could land at 1 */
  readonly spatter = 0.8
  override readonly strength = 0.85
  override readonly title = 'Fresh blood'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: `drips ${dripPitches.map(pitch => millimeters(pitch)).join(' and ')} apart are drawn no thinner than a pixel but no darker over it than they are wide; flecks of spatter up to ${millimeters(fleckRadius * 2)} across fade out at ${fades(fleckRadius * 2, 1)}; the domes flatten out at ${fades(roundingSize, 1)}`,
      },
      {
        base: 'light',
        description: 'every drip, bead and fleck is a rounded dome of wet blood with exact slopes, glossy under a clearcoat, catching the lamps along its rim; dried stains are matte',
      },
      {
        base: 'texture',
        description: `RGB tinted red under thin blood, covered by dark crimson where it is thick, stained rust-brown elsewhere; the drips run up to ${Math.round(this.run * 100)}% of the work’s height down from its top edge`,
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, surface: CanvasSurface) {
    paintSanguine(material, surface, {
      run: this.run,
      spatter: this.spatter,
    })
  }
}
