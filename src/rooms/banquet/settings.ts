import type {Vec3} from 'math'

import {dishIds, loadDish} from '#src/dishes/index.ts'
import {environmentRandom, isDefaultSeed} from '#src/lib/environmentSeed.ts'
import {banquet, banquetTable} from '#src/lib/gallery/banquet.ts'
import {loadPlate, plateIds} from '#src/plates/index.ts'

const edgePadding = 0.045

export type BanquetService = Awaited<ReturnType<typeof banquetSettings>>

/** Deal a service without replacement, reserving one random setting for the pumpkin so the Halloween Orb is attainable in every game. No mesh or physics world is needed to place it. */
export async function banquetSettings(seed: number) {
  const random = environmentRandom(seed).makeChild(['banquet', 'table'])
  const count = random.makeChild('count').rollInteger(5, 8)
  const china = isDefaultSeed(seed) ? plateIds[0] : random.makeChild('china').rollItem(plateIds)
  const courses = random.makeChild('dishes').pick(dishIds.filter(id => id !== 'pumpkin'), count - 1)
  const menu = random.makeChild('order').shuffle([...courses, 'pumpkin'] as const)
  const [plate, dishes] = await Promise.all([loadPlate(china), Promise.all(menu.map(loadDish))])
  // Slide a stretch of half to all of the tabletop along its length, then divide it into equal, full-width place settings.
  const halfLength = banquetTable.length / 2
  const spanLength = halfLength * (1 + random.makeChild('span-length').roll())
  const startZ = banquet.center[1] - halfLength + random.makeChild('span-offset').roll() * (banquetTable.length - spanLength)
  const cellLength = spanLength / count
  const inset = plate.radius + edgePadding
  return {
    plate,
    /** World z coordinates of the first and last edges of the service. */
    zSpan: [startZ, startZ + spanLength] as const,
    settings: dishes.map((dish, index) => {
      const spot = random.makeChild(['spot', index])
      const x = spot.makeChild('x').vary(banquet.center[0], banquetTable.width / 2 - inset)
      const z = spot.makeChild('z').vary(startZ + (index + 0.5) * cellLength, cellLength / 2 - inset)
      return {
        plateId: `prop-plate-${plate.id}-${index + 1}`,
        dish,
        position: [x, banquetTable.height, z] as Vec3,
        dishPosition: [x, banquetTable.height + plate.wellHeight, z] as Vec3,
        rotation: [0, spot.makeChild('yaw').roll() * 2 * Math.PI, 0] as Vec3,
      }
    }),
  }
}
