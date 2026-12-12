import type {RockForm} from '#src/lib/gallery/moonfall/StrangeRock.ts'
import type {PickupShape} from '#src/lib/gallery/pickups/Pickup.ts'
import type {BlobRockOptions} from 'blob-rock'

import BlobRock from 'blob-rock'

import ovalFoot from '#src/lib/gallery/pickups/ovalFoot.ts'

/** Adapt the rock’s rounded lobes to pickups. Three massless patches bear the weight on the welded terrain so a broad face can’t creep across it. */
export default function cast(options: BlobRockOptions, budget: number): RockForm {
  const rock = new BlobRock(options)
  const {size, volume} = rock
  const {shapes: lobes, centerOfMass: [x, , z]} = rock.getCollider({
    clearance: 0.004,
    minimumThickness: 0.003,
  })
  const shapes: Array<PickupShape> = lobes.map(({position, rotation, size: extent, border, weight}) => ({
    kind: 'box',
    position,
    rotation,
    size: extent,
    border,
    density: weight / (extent[0] * extent[1] * extent[2]),
  }))
  for (const patch of ovalFoot(size[0] * 0.3, size[2] * 0.3, 0.008, x, z)) {
    shapes.push({
      ...patch,
      density: 0,
    })
  }
  return {
    size,
    shapes,
    volume,
    ...rock.getMesh({budget}),
  }
}
