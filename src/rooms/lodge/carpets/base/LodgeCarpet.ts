import type {BufferGeometry, NodeMaterial} from 'three/webgpu'

/**
 * A carpet for the floor in front of the Lodge’s fire.
 *
 * Its geometry is a single mesh around the middle of the carpet, standing on the boards at y = 0, with +x and +z as in the room, so +z points toward the fire and the sofa covers the strip along −z.
 */
export default abstract class LodgeCarpet {
  /** what it is, for people */
  abstract readonly title: string
  /** Whoever asks for it owns it. */
  abstract createGeometry(): BufferGeometry
  /** Whoever asks for it owns it, along with every texture it reads. */
  abstract createMaterial(): NodeMaterial
}
