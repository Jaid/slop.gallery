import type {Vec3} from 'math'

import {dishIds, loadDish} from '#src/dishes/index.ts'
import {environmentRandom, isDefaultSeed} from '#src/lib/environmentSeed.ts'
import {banquet, banquetTable} from '#src/lib/gallery/banquet.ts'
import {loadPlate, plateIds} from '#src/plates/index.ts'

const edgePadding = 0.045

export type BanquetService = Awaited<ReturnType<typeof banquetSettings>>

/** Deal a service of 5–10 dishes without replacement, in random order along the table, each smaller or larger than its normal size with equal odds and mostly close to it. It starts out above its plate, onto which Rapier drops it, so nothing here has to know where it will rest. */
export async function banquetSettings(seed: number) {
  const random = environmentRandom(seed).makeChild(['banquet', 'table'])
  const count = random.makeChild('count').rollInteger(5, 10)
  const china = isDefaultSeed(seed) ? plateIds[0] : random.makeChild('china').rollItem(plateIds)
  const menu = random.makeChild('menu').shuffle(dishIds, count)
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
        dishPosition: [x, banquetTable.height + plate.wellHeight + plate.dropHeight, z] as Vec3,
        rotation: [0, spot.makeChild('yaw').roll() * 2 * Math.PI, 0] as Vec3,
        scale: random.makeChild(['scale', dish.id]).rollTriangular(...dish.scales),
      }
    }),
  }
}
