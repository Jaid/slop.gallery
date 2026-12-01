import {RigidBody, TrimeshCollider} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

import Curio from '#component/Curio'
import {banquet, banquetPlates, banquetTable} from '#src/lib/gallery/banquet.ts'
import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'

import {banquetFood} from '../../food/index.ts'
import {plateCollision, plateGeometry, porcelain} from './plate.ts'

/** The china stays on the table; each piece of food can be picked up separately. */
export default function BanquetSpread() {
  const geometry = useDisposable(useMemo(() => plateGeometry(graphicsProfile.curveDetail), []))
  const material = useDisposable(useMemo(porcelain, []))
  const collision = useMemo(plateCollision, [])
  return <>
    <RigidBody colliders={false} name='banquet-china' position={[banquet.center[0], banquetTable.height, banquet.center[1]]} type='fixed'>
      {Object.entries(banquetPlates).map(([id, [x, z]]) => <group key={id} name={`plate-${id}`} position={[x, 0, z]}>
        <TrimeshCollider args={collision} />
        <mesh castShadow geometry={geometry} material={material} name='porcelain' receiveShadow />
      </group>)}
    </RigidBody>
    {banquetFood.map(food => <Curio key={food.id} curio={food} />)}
  </>
}
