import {ConvexHullCollider, CylinderCollider, RigidBody} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

import Orbitable from '#component/Orbitable'
import {banquetPlate, banquetSettings, banquetTable} from '#src/lib/gallery/banquet.ts'
import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'

import BanquetServiceModel from '../../service/BanquetServiceModel.ts'

const {radius, wellHeight} = banquetPlate
const orbit = {
  radius,
  floorY: banquetTable.height,
}

/** The plated still lifes in the table’s frame. Each well supports real props; the four fixed servings can be inspected with V. */
export default function BanquetService() {
  const model = useDisposable(useMemo(() => new BanquetServiceModel(graphicsProfile.curveDetail), []))
  return <RigidBody colliders={false} name='banquet-service' position={[0, banquetTable.height, 0]} type='fixed'>
    {Object.entries(banquetSettings).map(([id, [x, z]]) => <group key={id} position={[x, 0, z]}>
      <mesh castShadow geometry={model.plate} material={model.materials.porcelain} name={`banquet-plate-${id}`} receiveShadow />
      <CylinderCollider args={[wellHeight / 2, radius]} position={[0, wellHeight / 2, 0]} />
    </group>)}
    {model.servings.map(({center: [x, z], id, pieces, title}) => <Orbitable key={id} id={`banquet-${id}`} center={[0, 0.045, 0]} name={`banquet-${id}`} orbit={orbit} position={[x, wellHeight, z]} title={title}>
      {pieces.map(({name, parts, position, turn}) => <group key={name} name={name} position={position} rotation-y={turn ?? 0}>
        {parts.map(({geometry, material}, i) => <ConvexHullCollider key={i} args={[geometry.getAttribute('position').array]}>
          <mesh castShadow geometry={geometry} material={model.materials[material ?? 'food']} name={`${name}-${material ?? 'food'}`} receiveShadow />
        </ConvexHullCollider>)}
      </group>)}
    </Orbitable>)}
  </RigidBody>
}
