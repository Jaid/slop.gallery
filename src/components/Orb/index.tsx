import type {Vec3} from '#src/lib/gallery.ts'
import type {Orb as OrbKind} from '#src/orbs/index.ts'

import {BallCollider} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import {useEffect, useMemo} from 'react'

import GrabbableProp from '#src/components/Scene/GrabbableProp.tsx'
import {orbStriker} from '#src/lib/audio/impactSounds.ts'
import {useGallery} from '#src/lib/gallery.ts'
import {prepareOrb} from '#src/lib/gallery/preparation/OrbPreparation.tsx'
import {environmentSeed} from '#src/lib/gameSeed.ts'
import {orbBall, orbMass, orbRadius} from '#src/orbs/index.ts'

/** the ball every orb rolls on, as heavy as an orb is */
const collider = <BallCollider args={[orbRadius]} mass={orbMass} />

/** A glass ball, filled with its orb’s scene if it has one, which rolls when knocked, rolls forward when thrown, spinning like a top on a sprint, and clinks against what it strikes, casts its orb’s mood over the world while held and is an ingredient of the fusion of a portrait it is thrown into, contributing whatever its orb contributes, and used up by its success, which leaves the orb’s remains, if any. Picked up, it prepares everything it brings to its fusion, like the `load_orb` WebMCP tool except for the glass it already has, so the throw that may follow compiles and builds nothing as the portal opens. */
export default function Orb({id, orb, position, withheld}: {
  /** its prop’s id, unique in the world, the orb’s own prop id by default */
  id?: string
  orb: OrbKind
  position: Vec3
  /** whether it enters the world held by a fusion’s portal, as the remains of an orb the fusion uses up */
  withheld?: boolean
}) {
  const propId = id ?? orb.propId
  const material = useDisposable(useMemo(() => orb.glass({radius: orbRadius}), [orb]))
  const ingredient = useMemo(() => orb.ingredient(environmentSeed), [orb])
  const held = useGallery(state => state.held === propId)
  // A pickup after the first prepares nothing anew unless something took over what was prepared, like the last fusion did.
  useEffect(() => {
    if (held) {
      prepareOrb(orb, 'pickup')
    }
  }, [held, orb])
  return <GrabbableProp id={propId} collider={collider} consumable ingredient={ingredient} mood={orb.mood} orb={orb} orbit={{radius: orbRadius * 1.3}} position={position} remains={orb.remains} rolls striker={orbStriker} title={orb.title} type='dynamic' withheld={withheld}>
    <mesh castShadow dispose={null} geometry={orbBall()} material={material} />
  </GrabbableProp>
}
