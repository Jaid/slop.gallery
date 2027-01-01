import {Geofence} from 'geofency'

import {antechamberRiser} from '#src/lib/gallery/antechamber.ts'
import {groundFenceY} from '#src/lib/gallery/floors.ts'
import salon, {salonCeiling} from '#src/lib/gallery/salon.ts'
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
  // The meter under the Lobby’s east walk belongs to the Salon only downstairs.
  override readonly air = [
    floorBox(salonMezzanine.size, salonMezzanine.soffitY, salonLanternTopY - salonMezzanine.soffitY, [salonMezzanine.offsetX, 0]),
    floorBox(salon.size, 0, salonMezzanine.soffitY),
  ]
  override readonly description = 'Hung frame to frame. Judged elbow to elbow.'
  override readonly fence = new Geofence([{
    ...footprint([this.air[0]]),
    floor: salonMezzanine.soffitY,
  }, {
    ...footprint([this.air[1]]),
    y: groundFenceY,
    y2: salonMezzanine.soffitY,
  }])
  override readonly height = salonCeiling.y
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
      upperMap: {
        from: salonMezzanine.floorY - antechamberRiser / 2,
        map: upperMap,
      },
      slots,
      // The lantern’s windows let the sun in as narrow shafts, which need thicker air than a whole glazed ceiling to show.
      volumetricSun: 2.2,
    })
  }
}
