import type PickupKind from '#src/lib/gallery/pickups/Pickup.ts'
import type {PickupCollider, PickupModel} from '#src/lib/gallery/pickups/Pickup.ts'
import type {Vec3} from '#src/lib/gallery/types.ts'
import type {ReactNode} from 'react'

import {BallCollider, CapsuleCollider, CuboidCollider, CylinderCollider, RoundCuboidCollider, RoundCylinderCollider} from '@react-three/rapier'
import {useMemo} from 'react'

import GrabbableProp from '#src/components/Scene/GrabbableProp.tsx'

/** The model is owned by the caller: several pickups can wear the same china without sharing their bodies. */
export default function Pickup({item, id = item.propId, model, position, rotation, children}: {
  children?: ReactNode
  id?: string
  item: PickupKind
  model: PickupModel
  position: Vec3
  rotation: Vec3
}) {
  const collider = useMemo(() => item.colliders.map((shape, index) => <Shape key={index} collider={shape} />), [item])
  return <GrabbableProp id={id} angularDamping={item.angularDamping} collider={collider} orbit={{radius: item.reach}} position={position} rotation={rotation} title={item.title} type={item.type}>
    <PickupMeshes model={model} />
    {children}
  </GrabbableProp>
}

export function PickupMeshes({model}: {model: PickupModel}) {
  return model.parts.map(({geometry, material, name}) => <mesh key={name} castShadow geometry={geometry} material={material} name={name} receiveShadow />)
}

/** One collider of a pickup’s body, as its shape says. */
function Shape({collider}: {collider: PickupCollider}) {
  const {mass, position, rotation} = collider
  const placed = {
    mass,
    position,
    rotation,
  }
  switch (collider.shape) {
    case 'ball': {
      return <BallCollider args={collider.args} {...placed} />
    }
    case 'capsule': {
      return <CapsuleCollider args={collider.args} {...placed} />
    }
    case 'cuboid': {
      return <CuboidCollider args={collider.args} {...placed} />
    }
    case 'cylinder': {
      return <CylinderCollider args={collider.args} {...placed} />
    }
    case 'roundCuboid': {
      return <RoundCuboidCollider args={collider.args} {...placed} />
    }
    case 'roundCylinder': {
      return <RoundCylinderCollider args={collider.args} {...placed} />
    }
  }
}
