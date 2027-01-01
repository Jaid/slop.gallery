import type {Placement} from '#src/lib/gallery.ts'
import type {Group} from 'three/webgpu'

import {useThree} from '@react-three/fiber'
import {useRef} from 'react'
import {Raycaster, Vector3} from 'three/webgpu'

import OrbitViewing from '#component/OrbitViewing'
import PlacementPreview from '#component/PlacementPreview'

import useInteractionDiagnostics from './interaction/useInteractionDiagnostics.ts'
import useInteractionEvents from './interaction/useInteractionEvents.ts'
import useInteractionFrame from './interaction/useInteractionFrame.ts'

export default function Interaction() {
  const {camera, renderer, controls} = useThree()
  const ghost = useRef<Group>(null)
  const ray = useRef(Object.assign(new Raycaster, {firstHitOnly: true}))
  const placement = useRef<Placement | null>(null)
  const direction = useRef(new Vector3)
  const previousHeld = useRef<string | null>(null)
  useInteractionEvents({
    camera,
    controls,
    renderer,
    placement,
  })
  useInteractionDiagnostics(camera, renderer, placement)
  useInteractionFrame(camera, {
    direction,
    ghost,
    placement,
    previousHeld,
    ray,
  })
  return <>
    <OrbitViewing />
    <group visible={false} ref={ghost}>
      <PlacementPreview />
    </group>
  </>
}
