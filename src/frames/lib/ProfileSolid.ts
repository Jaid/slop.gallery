import type {SectionPoint} from './FrameProfile.ts'

/** an edge of the outline as a line through the section: a point of it and how much further forward it lies per meter further out */
type OutlineEdge = {
  r: number
  slope: number
  z: number
}
/** a piece of the solid between two places out past the opening: what lies between the two edges of the outline that bound it there */
type Layer = {
  back: OutlineEdge
  front: OutlineEdge
}

/** how far out of the solid a point may lie and still count as held by it, in meters: more than the 32-bit coordinates of a placed ornament are off by, far less than anything that shows */
const tolerance = 1e-5
const depthOn = (edge: OutlineEdge, r: number) => edge.z + edge.slope * (r - edge.r)
/** the depths a triangle spans at a place out, between calls of {@link spanEdge} */
let spanBack = 0
let spanFront = 0
/** Widens the span by where the edge from (ra, za) to (rb, zb) crosses r, if it does; an edge straight back or forward counts with both of its ends. */
function spanEdge(r: number, ra: number, za: number, rb: number, zb: number) {
  if (r < Math.min(ra, rb) - 1e-12 || r > Math.max(ra, rb) + 1e-12) {
    return
  }
  const upright = Math.abs(rb - ra) < 1e-12
  const z = upright ? za : za + (zb - za) * Math.min(1, Math.max(0, (r - ra) / (rb - ra)))
  spanBack = Math.min(spanBack, z, upright ? zb : z)
  spanFront = Math.max(spanFront, z, upright ? zb : z)
}

/**
 * The solid within the outline of a moulding’s cross-section, closed from its last point back to its first, which tells what lies buried in it.
 *
 * Like the profile’s, its points lie `r` meters out past the opening’s edge and `z` meters in front of the frame’s middle. What touches its surface counts as held by it.
 */
export default class ProfileSolid {
  /** how far in front of the frame’s middle it starts */
  readonly back: number
  /** how many points its outline has */
  readonly corners: number
  /** how far in front of the frame’s middle it reaches */
  readonly front: number
  /** the places out past the opening where its outline has a point, nearest the opening first */
  private readonly breaks: Array<number>
  /** its layers in each stretch between two breaks, where no edge of the outline starts or ends, from the back forward */
  private readonly layers: Array<Array<Layer>>

  constructor(outline: ReadonlyArray<SectionPoint>) {
    const edges = outline.map(([r, z], index) => {
      const [nextR, nextZ] = outline[(index + 1) % outline.length]
      const [from, to] = r <= nextR ? [r, nextR] : [nextR, r]
      return {
        from,
        to,
        r,
        z,
        // An edge straight back or forward bounds no stretch.
        slope: to > from ? (nextZ - z) / (nextR - r) : 0,
      }
    })
    this.corners = outline.length
    this.back = Math.min(...outline.map(([, z]) => z))
    this.front = Math.max(...outline.map(([, z]) => z))
    this.breaks = [...new Set(outline.map(([r]) => r))].toSorted((a, b) => a - b)
    this.layers = this.breaks.slice(1).map((end, stretch) => {
      const start = this.breaks[stretch]
      const middle = (start + end) / 2
      // Sorted by depth, every other gap between the edges crossing the stretch is solid.
      const crossing = edges.filter(edge => edge.from <= start && edge.to >= end).toSorted((a, b) => depthOn(a, middle) - depthOn(b, middle))
      return Array.from({length: Math.floor(crossing.length / 2)}, (_, layer) => ({
        back: crossing[layer * 2],
        front: crossing[layer * 2 + 1],
      }))
    })
  }

  /** Whether the solid holds everything from the depth `back` to the depth `front` at `r` out past the opening, a single point if they are the same. */
  holdsDepths(r: number, back: number, front: number) {
    const {breaks} = this
    const last = breaks.length - 1
    if (back < this.back - tolerance || front > this.front + tolerance || r < breaks[0] - tolerance || r > breaks[last] + tolerance) {
      return false
    }
    const stretch = this.stretchAt(r)
    // At a break, the stretch on its other side may hold it instead.
    return this.stretchHolds(stretch, r, back, front) || stretch > 0 && r - breaks[stretch] <= tolerance && this.stretchHolds(stretch - 1, r, back, front) || stretch < last - 1 && breaks[stretch + 1] - r <= tolerance && this.stretchHolds(stretch + 1, r, back, front)
  }

  /**
   * Whether the solid holds the triangle of the section between the three points, each `r` out and `z` deep.
   */
  holdsTriangle(r0: number, z0: number, r1: number, z1: number, r2: number, z2: number) {
    const {breaks, layers} = this
    const from = Math.min(r0, r1, r2)
    const to = Math.max(r0, r1, r2)
    const back = Math.min(z0, z1, z2)
    const front = Math.max(z0, z1, z2)
    // Seen along the member, it stands in line straight up: a single place out.
    if (to - from < 1e-9) {
      return this.holdsDepths(from, back, front)
    }
    if (back < this.back - tolerance || front > this.front + tolerance || from < breaks[0] - tolerance || to > breaks.at(-1)! + tolerance) {
      return false
    }
    /** Takes the depths the triangle spans at r, each of its edges where it crosses r, into `spanBack` and `spanFront`. */
    const spanAt = (r: number) => {
      spanBack = Infinity
      spanFront = -Infinity
      spanEdge(r, r0, z0, r1, z1)
      spanEdge(r, r1, z1, r2, z2)
      spanEdge(r, r2, z2, r0, z0)
    }
    let start = Math.max(breaks[0], from)
    spanAt(start)
    for (let stretch = this.stretchAt(from); stretch < layers.length && breaks[stretch] < to; stretch++) {
      const end = Math.min(breaks[stretch + 1], to)
      if (end - start < 1e-12) {
        continue
      }
      const [nearBack, nearFront] = [spanBack, spanFront]
      spanAt(end)
      // Within a stretch, every layer is a trapezoid, so what of the triangle lies there is within it if its corners are: where it enters and leaves the stretch and the points of it in between.
      let within = false
      for (const layer of layers[stretch]) {
        const between = (r: number, low: number, high: number) => low >= depthOn(layer.back, r) - tolerance && high <= depthOn(layer.front, r) + tolerance
        const inside = (r: number, z: number) => r <= start || r >= end || between(r, z, z)
        if (between(start, nearBack, nearFront) && between(end, spanBack, spanFront) && inside(r0, z0) && inside(r1, z1) && inside(r2, z2)) {
          within = true
          break
        }
      }
      if (!within) {
        return false
      }
      start = end
    }
    return true
  }

  /** the stretch `r` out past the opening lies in, the first or the last one for places beyond them */
  private stretchAt(r: number) {
    const {breaks} = this
    let low = 0
    let high = breaks.length - 2
    while (low < high) {
      const middle = low + high + 1 >> 1
      if (breaks[middle] <= r) {
        low = middle
      } else {
        high = middle - 1
      }
    }
    return low
  }

  /** Whether one of the stretch’s layers holds everything from the depth `back` to the depth `front` at `r` out past the opening, or where the stretch ends nearest to that. */
  private stretchHolds(stretch: number, r: number, back: number, front: number) {
    const {breaks} = this
    const at = Math.min(breaks[stretch + 1], Math.max(breaks[stretch], r))
    const layers = this.layers[stretch]
    for (const layer of layers) {
      if (back >= depthOn(layer.back, at) - tolerance && front <= depthOn(layer.front, at) + tolerance) {
        return true
      }
    }
    return false
  }
}
