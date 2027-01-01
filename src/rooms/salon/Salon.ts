import {Geofence} from 'geofency'

import {antechamberRiser} from '#src/lib/gallery/antechamber.ts'
import {groundFenceY} from '#src/lib/gallery/floors.ts'
import salon from '#src/lib/gallery/salon.ts'
import {salonLanternTopY} from '#src/lib/gallery/salonLantern.ts'
import {salonMezzanine} from '#src/lib/gallery/salonMezzanine.ts'

import Room from '../base/Room.ts'
import floorBox from '../lib/floorBox.ts'
import footprint from '../lib/footprint.ts'
import cameras from './cameras.ts'
import map from './map.svg?raw'
import slots from './slots.ts'
import spawns from './spawns.ts'
import upperMap from './upperMap.svg?raw'
import walls from './walls.ts'

/** Lit through the windows of its lantern, without lamps of its own. */
export default class Salon extends Room {
  // The upper story’s over its deck up to the lantern’s finial, and the ground floor’s, which reaches past it on both long sides, in the west under the Lobby’s balcony. Both take in the well.
  override readonly air = [
    floorBox(salonMezzanine.size, 0, salonLanternTopY),
    floorBox(salon.size, 0, salonMezzanine.soffitY),
  ]
  override readonly description = 'Hung frame to frame. Judged elbow to elbow.'
  // Everything over its floor plan from the slab up, the lantern included.
  override readonly fence = new Geofence([{
    ...footprint(this.air),
    floor: groundFenceY,
  }])
  /** the upper story’s ceiling round the lantern */
  override readonly height = salonMezzanine.ceilingY
  override readonly id = 'salon'
  override readonly size = salon.size
  override readonly spawn = spawns['']

  constructor() {
    super({
      title: 'The Salon',
      mood: 'salon',
      frame: ['velvet'],
      cameras,
      spawns,
      skybox: 'sky',
      walls,
      map,
      // The mezzanine shows on the upper floor, from half a riser under its deck on, like the Lobby’s balcony.
      upperMap: {
        from: salonMezzanine.floorY - antechamberRiser / 2,
        map: upperMap,
      },
      slots,
      // The lantern’s windows let the sun in as narrow shafts, which need thicker air than a whole glazed ceiling to show.
      volumetricSun: 3,
    })
  }
}
