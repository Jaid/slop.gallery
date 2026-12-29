import type CarvedMesh from '../lib/CarvedMesh.ts'
import type {Course, Face} from './ashlar.ts'

import CarvedSegment from '../lib/CarvedSegment.ts'
import ashlar from './ashlar.ts'

export type PedestalShape = {
  /** how much is cut off its corners */
  arris: number
  base: ReadonlyArray<Course>
  cornice: ReadonlyArray<Course>
  /** the broad face between both */
  face: Face
}

/** A block that something stands on, with a face between its base and its cornice. */
export default class Pedestal extends CarvedSegment {
  constructor(mesh: CarvedMesh, protected readonly shape: PedestalShape, protected readonly x: number, protected readonly z: number) {
    super(mesh)
  }

  override apply() {
    const {arris, base, cornice} = this.shape
    this.mesh.carving.loft(detail => ashlar(this.x, this.z, [...base, ...this.getFace(detail === 1), ...cornice], arris), [], false, 32)
  }

  /** the courses of its face */
  protected getFace(_isSimple: boolean): ReadonlyArray<Course> {
    return this.shape.face
  }
}
