import {CoefficientCombineRule, CuboidCollider, RigidBody, TrimeshCollider} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'
import {DoubleSide} from 'three/webgpu'

import {steelMask} from '#src/lib/gallery/armor/plating.ts'
import {lodgeSpurArmor} from '#src/lib/gallery/bastionNetwork.ts'
import {suitOfArmor, suitOfArmorBoxes, suitOfArmorShoulders} from '#src/lib/gallery/suitOfArmor.ts'
import suitOfArmorGeometry from '#src/lib/gallery/suitOfArmorGeometry.ts'
import {createMetal, metalFinishes} from '#src/lib/materials/metals.ts'

/**
 * The empty suit of armor standing at the end of the Bastion’s blind branch beside the Lodge, looking back down it toward the link, the knight’s helmet resting on its shoulders, in the helmet’s steel.
 * It is a body of its own, top-heavy on its narrow feet: pushed, it tips over against the wall or onto the floor, and the helmet, loose on its shoulders, goes wherever the fall takes it, or holds on.
 */
export default function BastionArmor() {
  const geometry = useDisposable(useMemo(suitOfArmorGeometry, []))
  const shoulders = useMemo(suitOfArmorShoulders, [])
  // Its plates are open where they lap over each other, and its neck is empty.
  const steel = useDisposable(useMemo(() => createMetal(metalFinishes.armorSteel, {
    indoors: true,
    mask: steelMask.name,
    side: DoubleSide,
  }), []))
  return <RigidBody ccd colliders={false} friction={suitOfArmor.friction} name='bastion-armor' position={lodgeSpurArmor} restitution={suitOfArmor.restitution} type='dynamic'>
    {suitOfArmorBoxes.map(({friction, from, mass, name, to}) => <CuboidCollider
      key={name}
      args={[(to[0] - from[0]) / 2, (to[1] - from[1]) / 2, (to[2] - from[2]) / 2]}
      friction={friction ?? suitOfArmor.friction}
      frictionCombineRule={friction === undefined ? undefined : CoefficientCombineRule.Max}
      mass={mass}
      position={[(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2]}
      restitution={suitOfArmor.restitution}
    />)}
    {/* What the helmet rests on, weightless */}
    <TrimeshCollider args={shoulders} friction={suitOfArmor.friction} mass={0} restitution={suitOfArmor.restitution} />
    <mesh castShadow geometry={geometry} material={steel} name='bastion-armor-steel' receiveShadow />
  </RigidBody>
}
