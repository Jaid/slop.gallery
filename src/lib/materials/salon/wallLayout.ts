import type {RoomWall} from '#src/rooms/base/Room.ts'
import type {Node} from 'three/webgpu'

import {float, normalLocal, positionLocal, uniform} from 'three/tsl'
import {Vector4} from 'three/webgpu'

import {wallFace} from '#src/lib/gallery/architectureDimensions.ts'
import {frescoLayout, pompeianFresco, pompeianUpperStory} from '#src/lib/gallery/fresco.ts'
import {insideBy} from '#src/lib/materials/filters.ts'
import {bandBy} from '#src/lib/materials/walls/localWallPlane.ts'
import walls from '#src/rooms/salon/walls.ts'

type Float = Node<'float'>
type SalonWall = keyof typeof walls
/** what a wall hands in */
type Measure = {
  /** where its black bands stand along it, the last one repeated if it has fewer than four */
  bands: Vector4
  /** how high it is, where its socle ends and its frieze starts and ends */
  heights: Vector4
  /** how far it is from its middle to its corners, 0 for the moldings, and the bay without a frame its opening stands in: its middle and how far the bands beside it are from there; and how far the panels’ frames keep from the socle and the frieze */
  size: Vector4
}

/** Where the black bands stand on the blank east wall downstairs: in the gaps between its five works, so each hangs in a bay of its own, the wide one in the widest. */
const eastBands = [-4.3, -1.86, 1.86, 4.3] as const
/** the most bands a wall has */
const mostBands = 4

/** Where the black bands of a wall stand along it, from its middle. */
export function bandsOf(id: SalonWall): ReadonlyArray<number> {
  if (id === 'east') {
    return eastBands
  }
  const {holes = {}, width}: RoomWall = walls[id]
  const {bands} = frescoLayout({
    holes: Object.values(holes),
    width,
  })
  if (!bands.length || bands.length > mostBands) {
    throw new RangeError(`The fresco takes one to ${mostBands} bands on a wall, but ${id} has ${bands.length}.`)
  }
  return bands
}

/** what the stucco round the walls gets, which has no width */
const molding = new Vector4
/** the measures of every wall’s painted face and of the moldings round it, by the names `WallSurface` gives their meshes */
const measures = new Map<string, Measure>(Object.entries(walls).flatMap(([id, wall]) => {
  const {center, height, holes = {}, width}: RoomWall = wall
  const {frameRise, frieze, socle} = center[1] ? pompeianUpperStory : pompeianFresco
  const heights = new Vector4(height, socle, ...frieze)
  const bands = bandsOf(id as SalonWall)
  const padded = Array.from({length: mostBands}, (_, index) => bands[Math.min(index, bands.length - 1)])
  const hole = Object.values(holes).at(0)
  // A bay that ends before it begins keeps no point of the wall without a frame.
  const bay = hole ? [hole.u, Math.min(...bands.map(band => Math.abs(band - hole.u)))] as const : [0, -width] as const
  const painted = new Vector4(width / 2 - wallFace, ...bay, frameRise)
  const lanes = new Vector4(...padded)
  return ['wall', 'trim', 'cornice'].map(part => [`${part}-salon-${id}`, {
    bands: lanes,
    heights,
    size: part === 'wall' ? painted : molding,
  }] as const)
}))
/** what anything else gets: the stucco of the ground floor */
const fallback = measures.get('trim-salon-north')!
/** One of the measures of whatever is drawn. */
const handIn = (key: keyof Measure) => uniform(new Vector4).onObjectUpdate(({object}) => (measures.get(object!.name) ?? fallback)[key])

/** Where a point lies on the Salon’s walls. Every wall only hands in where its bands and its opening stand and how high its scheme reaches, so one material covers all of them, on both stories, and their moldings. */
export default function wallLayout() {
  const size = handIn('size')
  const lanes = handIn('bands')
  const heights = handIn('heights')
  const p = positionLocal.xy
  const pixel = p.fwidth().max(0.00001).toVar()
  return {
    p,
    /** the footprint of a pixel along x and y */
    pixel,
    /** how far the point lies from the nearest corner of the room */
    corner: size.x.sub(p.x.abs()),
    /** how high the wall is */
    height: heights.x,
    /** 1 on the moldings round the walls, 0 on the walls */
    trim: float(size.x.equal(0)),
    /** The painted scheme around a point, whose frames are drawn with lines of the given `radius`. */
    panel: (x: Float, y: Float, radius: Float | number) => {
      const {band, frameInset, fillet} = pompeianFresco
      const [socle, friezeFrom, friezeTo] = [heights.y, heights.z, heights.w]
      const distances = lanes.sub(x).abs()
      const stalk = distances.x.min(distances.y).min(distances.z).min(distances.w)
      // A frame turns at the nearest band or the corner. Between the bands beside a doorway or a window there is none.
      const border = stalk.sub(band / 2)
      const outsideBay = x.sub(size.y).abs().sub(size.z).sub(band / 2)
      const edge = border.min(outsideBay).min(size.x.sub(x.abs()))
      const side = float(frameInset).sub(edge)
      const base = socle.add(fillet)
      const cap = friezeFrom.sub(base).div(2).sub(y.sub(base.add(friezeFrom).div(2)).abs())
      const end = size.w.sub(cap)
      const field = insideBy(cap.negate(), pixel.y)
      const top = y.sub(friezeFrom.add(friezeTo).div(2)).abs().sub(friezeTo.sub(friezeFrom).div(2))
      const bands = insideBy(border, pixel.x).mul(field)
      const face = float(normalLocal.z.greaterThan(0.5))
      const dark = bands.add(insideBy(top, pixel.y)).add(insideBy(y.sub(socle), pixel.y)).mul(face)
      const foot = bandBy(y.sub(socle).sub(fillet / 2), fillet / 2, pixel.y)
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
