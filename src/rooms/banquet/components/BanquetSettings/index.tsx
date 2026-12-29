import type {PickupModel} from '#src/lib/gallery/pickups/Pickup.ts'
import type {Plate} from '#src/plates/index.ts'
import type {BanquetService} from '../../settings.ts'

import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

import Pickup from '#component/Pickup'
import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'

export default function BanquetSettings({service}: {service: BanquetService}) {
  const {plate, settings} = service
  const china = useDisposable(useMemo(() => plate.createModel(graphicsProfile.curveDetail), [plate]))
  return settings.map(setting => <Setting key={setting.plateId} china={china} plate={plate} setting={setting} />)
}

/** The food and its support are siblings: either can be lifted without the other. */
function Setting({china, plate, setting}: {
  china: PickupModel
  plate: Plate
  setting: BanquetService['settings'][number]
}) {
  const {dish, dishPosition, plateId, position, rotation, scale} = setting
  const serving = useDisposable(useMemo(() => dish.createModel(graphicsProfile.curveDetail), [dish]))
  return <>
    <Pickup id={plateId} item={plate} model={china} position={position} rotation={rotation} />
    <Pickup item={dish} model={serving} position={dishPosition} rotation={rotation} scale={scale} />
  </>
}
