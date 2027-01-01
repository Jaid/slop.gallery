import type {Node} from 'three/webgpu'

type Float = Node<'float'>

/**
 * A rounded bead of the given radius around `offset`, as a pixel `width` wide sees it at `distance`: how much of its crown the pixel covers and how steeply it rises across it, both on average.
 *
 * Either is worked out exactly, so a bead thinner than a pixel fades into its surroundings instead of breaking into dashes that crawl along it.
 */
export default function bead(distance: Float, width: Float, offset: Float | number, radius: number) {
  const at = distance.sub(offset)
  const [from, to] = [at.sub(width.mul(0.5)), at.add(width.mul(0.5))].map(end => end.div(radius).clamp(-1, 1).toVar())
  const area = (end: Float) => end.sub(end.mul(end).mul(end).div(3))
  return {
    cover: area(to).sub(area(from)).mul(radius).div(width),
    rise: from.mul(from).sub(to.mul(to)).div(width),
  }
}
