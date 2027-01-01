import type {RoomWall} from '#src/rooms/base/Room.ts'
import type {Node} from 'three/webgpu'

import {float, mix, normalLocal, positionLocal, uniform} from 'three/tsl'
import {Vector4} from 'three/webgpu'

import {wallFace} from '#src/lib/gallery/architectureDimensions.ts'
import {frescoLayout, pompeianFresco} from '#src/lib/gallery/fresco.ts'
import {insideBy} from '#src/lib/materials/filters.ts'
import {bandBy} from '#src/lib/materials/walls/localWallPlane.ts'
import walls from '#src/rooms/salon/walls.ts'

type Float = Node<'float'>
type SalonWall = keyof typeof walls

/** Where the black bands stand on the blank east wall, to either side of its middle: in the gaps between its five works, so each hangs in a bay of its own, the wide one in the widest. */
const eastBands = [1.86, 4.3] as const

/** Where the black bands of a wall stand right of its middle, as its left half mirrors them. */
export function bandsOf(id: SalonWall): ReadonlyArray<number> {
  if (id === 'east') {
    return eastBands
  }
  const {holes = {}, width}: RoomWall = walls[id]
  const {bands} = frescoLayout({
    holes: Object.values(holes),
    width,
  })
  return bands.slice(Math.floor(bands.length / 2))
}

/** the first and the second band of each wall, or the same one twice, how far it is from its middle to its corner and whether an opening stands in its middle bay, by the names `WallSurface` gives the painted faces */
const measures = new Map<string, Vector4>(Object.entries(walls).map(([id, wall]) => {
  const [first, second = first] = bandsOf(id as SalonWall)
  return [`wall-salon-${id}`, new Vector4(first, second, wall.width / 2 - wallFace, Number('holes' in wall))]
}))
/** what the stucco round them gets, which has no width */
const molding = new Vector4

/** Where a point lies on the Salon’s walls. All four are symmetric, with at most two bands on either half, so every wall only hands in where those stand, and one material covers all of them and their moldings. */
export default function wallLayout() {
  const size = uniform(new Vector4).onObjectUpdate(({object}) => measures.get(object!.name) ?? molding)
  const p = positionLocal.xy
  // Measured before the halves fold onto each other, so it holds at a band down the middle or right in the corner of a panel too.
  const pixel = p.fwidth().max(0.00001).toVar()
  return {
    p,
    /** the footprint of a pixel along x and y */
    pixel,
    /** how far the point lies from the nearest corner of the room */
    corner: size.z.sub(p.x.abs()),
    /** 1 on the moldings round the walls, 0 on the walls */
    trim: float(size.z.equal(0)),
    /** The painted scheme around a point, whose frames are drawn with lines of the given `radius`. */
    panel: (x: Float, y: Float, radius: Float | number) => {
      const {band, frameInset, frameRise, socle, fillet, frieze} = pompeianFresco
      const u = x.abs()
      const toFirst = u.sub(size.x)
      const toSecond = u.sub(size.y).abs()
      const stalk = toFirst.abs().min(toSecond)
      // A frame turns at the nearest band or the corner. Beside a band that faces a doorway or a window there is none.
      const border = stalk.sub(band / 2)
      const edge = mix(border, toFirst.min(toSecond).sub(band / 2), size.w).min(size.z.sub(u))
      const side = float(frameInset).sub(edge)
      const base = socle + fillet
      const cap = float((frieze[0] - base) / 2).sub(y.sub((base + frieze[0]) / 2).abs())
      const end = float(frameRise).sub(cap)
      const field = insideBy(cap.negate(), pixel.y)
      const top = y.sub((frieze[0] + frieze[1]) / 2).abs().sub((frieze[1] - frieze[0]) / 2)
      const bands = insideBy(border, pixel.x).mul(field)
      const face = float(normalLocal.z.greaterThan(0.5))
      const dark = bands.add(insideBy(top, pixel.y)).add(insideBy(y.sub(socle), pixel.y)).mul(face)
      const foot = bandBy(y.sub(socle + fillet / 2), fillet / 2, pixel.y)
      // The difference of two covered rectangles, which still holds where both edges of a line fall into one pixel.
      const vertical = bandBy(side, radius, pixel.x).mul(insideBy(end.sub(radius), pixel.y))
      const horizontal = bandBy(end, radius, pixel.y).mul(insideBy(side.add(radius), pixel.x))
      return {
        /** how far it is to the middle of the nearest band, and to its edge */
        stalk,
        border,
        /** how far inside the field between the socle and the frieze the point lies, and whether it does */
        cap,
        field,
        /** how far beyond the frieze’s edges it lies, how much of the pixel the socle’s ochre fillet covers and how much black does */
        top,
        foot,
        dark,
        /** whether this is the face into the room */
        face,
        /** how far beyond the frame of its panel the point lies, sideways and up or down, and how much of the pixel that covers */
        side,
        end,
        frame: vertical.add(horizontal),
      }
    },
  }
}
