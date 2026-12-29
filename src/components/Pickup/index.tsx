import type PickupKind from '#src/lib/gallery/pickups/Pickup.ts'
import type {PickupCollider, PickupModel} from '#src/lib/gallery/pickups/Pickup.ts'
import type {Vec3} from '#src/lib/gallery/types.ts'
import type {ReactNode} from 'react'

import {BallCollider, CapsuleCollider, CuboidCollider, CylinderCollider, RoundCuboidCollider, RoundCylinderCollider} from '@react-three/rapier'
import {useMemo} from 'react'

import GrabbableProp from '#src/components/Scene/GrabbableProp.tsx'

/** The model is owned by the caller: several pickups can wear the same china without sharing their bodies. At another `scale` than 1, its meshes and its body grow or shrink around its origin; its children don’t. */
export default function Pickup({item, id = item.propId, model, position, rotation, scale = 1, children}: {
  children?: ReactNode
  id?: string
  item: PickupKind
  model: PickupModel
  position: Vec3
  rotation: Vec3
  scale?: number
}) {
  const collider = useMemo(() => item.collidersAt(scale).map((shape, index) => <Shape key={index} collider={shape} />), [item, scale])
  // A larger one is inspected from farther away, but a smaller one from no nearer, where the lens would cut into it and only see it from above.
  const reach = item.reach * Math.max(1, scale)
  return <GrabbableProp id={id} angularDamping={item.angularDamping} collider={collider} orbit={{radius: reach}} position={position} rotation={rotation} title={item.title} type={item.type}>
    <PickupMeshes model={model} scale={scale} />
    {children}
  </GrabbableProp>
}

export function PickupMeshes({model, scale = 1}: {
  model: PickupModel
  scale?: number
}) {
  return model.parts.map(({geometry, material, name}) => <mesh key={name} castShadow geometry={geometry} material={material} name={name} receiveShadow scale={scale} />)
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
