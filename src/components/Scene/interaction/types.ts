import type {Placement} from '#src/lib/gallery.ts'
import type {Group, Quaternion, Raycaster, Vector3} from 'three/webgpu'

export type MutableRef<T> = {
  current: T
}

export type FirstPose = {
  position: Vector3
  rotation: Quaternion
}

export type InteractionFrameRefs = {
  direction: MutableRef<Vector3>
  firstPose: MutableRef<FirstPose | null>
  ghost: MutableRef<Group | null>
  introduced: MutableRef<boolean>
  placement: MutableRef<Placement | null>
  previousHeld: MutableRef<string | null>
  ray: MutableRef<Raycaster>
}
