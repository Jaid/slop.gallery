import type {Point} from '../lib/SquaredPaper.ts'

import {BufferGeometry, Color, Float32BufferAttribute, ShapeUtils, Vector2} from 'three/webgpu'

import {insetPolygon} from '#src/lib/geometry.ts'

import {signedArea} from './contours.ts'

/** Pieces of felt cut out with rounded rims and laid on each other, gathered into one geometry. */
export default class Felt {
  private readonly dyes: Array<number> = []
  private readonly pieces: Array<{
    top: number
    triangles: Array<number>
  }> = []
  private readonly positions: Array<number> = []

  /**
   * A piece from the height `from` up to `to`, rounded over `rim` meters at its edges.
   *
   * @param outlines the outline of the piece, then those of its holes
   */
  add(outlines: ReadonlyArray<ReadonlyArray<Point>>, {dye, from, rim, to}: {
    dye: number
    from: number
    rim: number
    to: number
  }) {
    const color = new Color(dye).toArray()
    const triangles: Array<number> = []
    const faces = outlines.map((given, index) => {
      // The piece lies to the left of every outline, so a hole runs the other way.
      const outline = signedArea(given) > 0 === (index === 0) ? given : given.toReversed()
      // Insetting goes toward the middle of an outline, which for a hole is out of the piece.
      const inset = (distance: number) => insetPolygon(outline, index ? -distance : distance)
      const rings = [
        [outline, from, 0.3],
        [inset(rim * 0.3), to - (to - from) * 0.3, 0.8],
        [inset(rim), to, 1],
      ] as const
      const first = this.positions.length / 3
      for (const [ring, height, shade] of rings) {
        for (const [x, z] of ring) {
          this.positions.push(x, height, z)
          this.dyes.push(...color, shade)
        }
      }
      const count = outline.length
      for (let ring = 0; ring < rings.length - 1; ring++) {
        for (let corner = 0; corner < count; corner++) {
          const a = first + ring * count + corner
          const b = first + ring * count + (corner + 1) % count
          triangles.push(a, a + count, b, b, a + count, b + count)
        }
      }
      return {
        first: first + (rings.length - 1) * count,
        ring: rings.at(-1)![0].map(([x, z]) => new Vector2(x, z)),
      }
    })
    const [outer, ...holes] = faces.map(({ring}) => ring)
    const indices = faces.flatMap(({first, ring}) => ring.map((_, corner) => first + corner))
    for (const [a, b, c] of ShapeUtils.triangulateShape(outer, holes)) {
      // Counterclockwise in x and z is clockwise seen from above.
      triangles.push(indices[a], indices[c], indices[b])
    }
    this.pieces.push({
      top: to,
      triangles,
    })
  }

  /** Draws the highest pieces first, so whatever they cover fails the depth test before it is shaded. */
  build() {
    const geometry = new BufferGeometry
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('dye', new Float32BufferAttribute(this.dyes, 4))
    geometry.setIndex(this.pieces.toSorted((a, b) => b.top - a.top).flatMap(({triangles}) => triangles))
    geometry.computeVertexNormals()
    return geometry
  }
}
