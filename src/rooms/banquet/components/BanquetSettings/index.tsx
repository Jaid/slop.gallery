import type {PickupModel} from '#src/lib/gallery/pickups/Pickup.ts'
import type {Plate} from '#src/plates/index.ts'
import type {BanquetService} from '../../settings.ts'

import Branch from 'branch-component'
import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

import Pickup, {PickupMeshes} from '#component/Pickup'
import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'

export default function BanquetSettings({service}: {service: BanquetService}) {
  const {plate, settings} = service
  const china = useDisposable(useMemo(() => plate.createModel(graphicsProfile.curveDetail), [plate]))
  return settings.map(setting => <Setting key={setting.plateId} china={china} plate={plate} setting={setting} />)
}

/** The food and its support are siblings. Lifting the china takes the well, rim and any spilled sauce with it, never a fixed or parented food body. */
function Setting({china, plate, setting}: {
  china: PickupModel
  plate: Plate
  setting: BanquetService['settings'][number]
}) {
  const {dish, dishPosition, plateId, position, rotation, scale} = setting
  const serving = useDisposable(useMemo(() => dish.createModel(graphicsProfile.curveDetail), [dish]))
  return <>
    <Pickup id={plateId} item={plate} model={china} position={position} rotation={rotation}>
      <Branch if={serving.onPlate}><group position-y={plate.wellHeight}><PickupMeshes model={serving.onPlate!} scale={scale} /></group></Branch>
    </Pickup>
    <Pickup item={dish} model={serving} position={dishPosition} rotation={rotation} scale={scale} />
  </>
}
