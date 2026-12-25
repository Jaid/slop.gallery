import type CarvedMesh from './CarvedMesh.ts'

/** A part of a work that carves itself. The other parts of its mesh may not exist yet while it is constructed, but they do in `apply`. */
export default abstract class CarvedSegment<Mesh extends CarvedMesh = CarvedMesh> {
  constructor(protected readonly mesh: Mesh) {}

  /** Carves it into the `carving` of its mesh. */
  abstract apply(): void
}
