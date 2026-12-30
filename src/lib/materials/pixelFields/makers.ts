
import quarry from '../bastion/quarry.ts'
import limeAndLeaf from '../vesper/limeAndLeaf.ts'
import palmettes from '../vesper/palmettes.ts'

/** What makes the pixels of every field a worker is asked for, row by row from v = 0, see {@link pixelField}. */
const makers = {
  limeAndLeaf,
  palmettes,
  quarry,
} satisfies Record<string, () => Uint8Array<ArrayBuffer>>
export type PixelFieldName = keyof typeof makers

export default makers
