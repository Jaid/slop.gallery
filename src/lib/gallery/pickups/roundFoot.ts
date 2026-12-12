import ovalFoot from './ovalFoot.ts'

/** Three contact patches across a flat round base, see {@link ovalFoot}. */
export default function roundFoot(radius: number, height: number, x = 0, z = 0) {
  return ovalFoot(radius, radius, height, x, z)
}
