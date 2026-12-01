import type {Setting} from '../../food/index.ts'

import {MeshCollider, RigidBody, TrimeshCollider} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

import Orbitable from '#component/Orbitable'
import {banquetSettings, banquetTable, plateWell} from '#src/lib/gallery/banquet.ts'
import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'

import {courses} from '../../food/index.ts'
import {chinaMaterial, plateCollision, plateGeometry} from '../../food/plate.ts'

const {curveDetail} = graphicsProfile
const orbit = {
  radius: 0.18,
  floorY: banquetTable.height,
}
/** In the room’s frame. Each fixed surface has its actual profile in Rapier, including the well below the loose pumpkin. */
export default function TableSettings() {
  const plate = useDisposable(useMemo(() => plateGeometry(curveDetail), []))
  const collision = useMemo(plateCollision, [])
  const china = useDisposable(useMemo(chinaMaterial, []))
  return (Object.keys(banquetSettings) as Array<Setting>).map(course => {
    const {x, z, scale, yaw} = banquetSettings[course]
    return <RigidBody key={course} colliders={false} name={`banquet-setting-${course}`} position={[x, banquetTable.height, z]} rotation={[0, yaw, 0]} type='fixed'>
      <TrimeshCollider args={collision} scale={[scale[0], 1, scale[1]]} />
      <mesh castShadow geometry={plate} material={china} name={`banquet-plate-${course}`} receiveShadow scale={[scale[0], 1, scale[1]]} />
      <Serving course={course} />
    </RigidBody>
  })
}

/** The plated still lifes can be inspected with V. The pumpkin remains a separate grabbable prop, not part of its charger. */
function Serving({course}: {course: Setting}) {
  const recipe = courses[course]
  const serving = useDisposable(useMemo(() => recipe?.model(curveDetail), [recipe]))
  if (!recipe || !serving) {
    return null
  }
  return <Orbitable id={`banquet-${course}`} center={[0, 0.025, 0]} orbit={orbit} position={[0, plateWell.height, 0]} title={recipe.title}>
    <MeshCollider type='trimesh'>
      {serving.parts.map(({name, geometry, material}) => <mesh key={name} castShadow geometry={geometry} material={material} name={name} receiveShadow />)}
    </MeshCollider>
  </Orbitable>
}
