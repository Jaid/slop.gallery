import {CylinderCollider, RigidBody, TrimeshCollider} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import {Fragment, useMemo} from 'react'

import {banquetPlate, banquetSettings, banquetTable} from '#src/lib/gallery/banquet.ts'
import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'

import {ChargerGlaze, plateGeometry, plateRimCollider} from './plate.ts'

/** Five plates share the same china. The well, not the top of a bounding cylinder around the raised rim, supports the food. */
export default function BanquetPlates() {
  const geometry = useDisposable(useMemo(() => plateGeometry(72 * graphicsProfile.curveDetail), []))
  const glaze = useDisposable(useMemo(() => new ChargerGlaze, []))
  const rim = useMemo(plateRimCollider, [])
  const {wellRadius, wellHeight} = banquetPlate
  return <RigidBody colliders={false} position={[0, banquetTable.height, 0]} type='fixed'>
    {Object.entries(banquetSettings).map(([course, {x, z}]) => <Fragment key={course}>
      <CylinderCollider args={[wellHeight / 2, wellRadius + 0.002]} position={[x, wellHeight / 2, z]} />
      <TrimeshCollider args={rim} position={[x, 0, z]} />
      <mesh castShadow geometry={geometry} material={glaze} name={`banquet-plate-${course}`} position={[x, 0, z]} receiveShadow />
    </Fragment>)}
  </RigidBody>
}
