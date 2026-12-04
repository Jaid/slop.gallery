import type {Vec3} from 'math'

import {dishIds, loadDish} from '#src/dishes/index.ts'
import {environmentRandom, isDefaultSeed} from '#src/lib/environmentSeed.ts'
import {banquet, banquetTable} from '#src/lib/gallery/banquet.ts'
import {loadPlate, plateIds} from '#src/plates/index.ts'

const edgePadding = 0.045
const plateGap = 0.035

export type BanquetService = Awaited<ReturnType<typeof banquetSettings>>

/** Deal a service without replacement, reserving one random setting for the pumpkin so the Halloween Orb is attainable in every game. No mesh or physics world is needed to place it. */
export async function banquetSettings(seed: number) {
  const random = environmentRandom(seed).makeChild(['banquet', 'table'])
  const count = random.makeChild('count').rollInteger(5, 8)
  const china = isDefaultSeed(seed) ? plateIds[0] : random.makeChild('china').rollItem(plateIds)
  const courses = random.makeChild('dishes').pick(dishIds.filter(id => id !== 'pumpkin'), count - 1)
  const menu = random.makeChild('order').shuffle([...courses, 'pumpkin'] as const)
  const [plate, dishes] = await Promise.all([loadPlate(china), Promise.all(menu.map(loadDish))])
  // Reserve a diameter and a gap per neighbor. Sorting random points in the remaining length distributes the slack between and beyond the settings without a grid or a packing retry.
  const inset = plate.radius + edgePadding
  const stride = 2 * plate.radius + plateGap
  const slack = banquetTable.length - 2 * inset - (count - 1) * stride
  const spots = dishes.map((_dish, index) => random.makeChild(['spot', index]))
  const offsets = spots.map(spot => spot.makeChild('z').roll() * slack).toSorted((a, b) => a - b)
  return {
    plate,
    settings: dishes.map((dish, index) => {
      const x = banquet.center[0] + spots[index].makeChild('x').rollRadius(banquetTable.width / 2 - inset)
      const z = banquet.center[1] - banquetTable.length / 2 + inset + index * stride + offsets[index]
      return {
        plateId: `prop-plate-${plate.id}-${index + 1}`,
        dish,
        position: [x, banquetTable.height, z] as Vec3,
        dishPosition: [x, banquetTable.height + plate.wellHeight, z] as Vec3,
        rotation: [0, spots[index].makeChild('yaw').roll() * 2 * Math.PI, 0] as Vec3,
      }
    }),
  }
}
