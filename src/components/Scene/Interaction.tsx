import type {Placement} from '#src/lib/gallery.ts'
import type {FirstPose} from './interaction/types.ts'
import type {Group} from 'three/webgpu'

import {useThree} from '@react-three/fiber'
import Branch from 'branch-component'
import {useRef} from 'react'
import {Raycaster, Vector3} from 'three/webgpu'

import OrbitViewing from '#component/OrbitViewing'
import PlacementPreview from '#component/PlacementPreview'
import {useGallery} from '#src/lib/gallery.ts'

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
  const firstPose = useRef<FirstPose | null>(null)
  const introduced = useRef(false)
  const artwork = useGallery(s => s.portraits.find(portrait => portrait.id === s.held))
  useInteractionEvents({
    camera,
    controls,
    renderer,
    placement,
    firstPose,
  })
  useInteractionDiagnostics(camera, renderer, placement)
  useInteractionFrame(camera, {
    direction,
    firstPose,
    ghost,
    introduced,
    placement,
    previousHeld,
    ray,
  })
  return <>
    <OrbitViewing />
    <group visible={false} ref={ghost}>
      <Branch if={artwork}><PlacementPreview key={artwork?.id} portrait={artwork!} /></Branch>
    </group>
  </>
}
