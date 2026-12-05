import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

import {lightIndoors} from '../materials/lights/index.ts'
import PlankFloorMaterial from '../materials/PlankFloorMaterial.ts'
import {lodgeFloorOil, lodgeFloorPlanks} from './lodge.ts'

/** The Lodge’s oiled planks for one floor of them, lit only by indoor lights. They mirror nothing in any graphics mode, unlike the Corridor’s oak at the same height. */
export default function useLodgeFloor() {
  return useDisposable(useMemo(() => lightIndoors(new PlankFloorMaterial(lodgeFloorPlanks, false, lodgeFloorOil)), []))
}
