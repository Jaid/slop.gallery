import type {Placement} from '#src/lib/gallery.ts'
import type {Group, Raycaster, Vector3} from 'three/webgpu'

export type MutableRef<T> = {
  current: T
}

export type InteractionFrameRefs = {
  direction: MutableRef<Vector3>
  ghost: MutableRef<Group | null>
  placement: MutableRef<Placement | null>
  previousHeld: MutableRef<string | null>
  ray: MutableRef<Raycaster>
}
