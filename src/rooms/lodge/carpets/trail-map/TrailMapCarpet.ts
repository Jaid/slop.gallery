import LodgeCarpet from '../base/LodgeCarpet.ts'
import createTrailMapGeometry from './TrailMapGeometry.ts'
import TrailMapMaterial from './TrailMapMaterial.ts'

/** A hiking map in layers of tufted wool, cut along the contours of a mountain by a lake: no border, no symmetry and no straight edge. A trail is sewn from a cabin round the water up to the summit, and the map’s north is the fire. */
export default class TrailMapCarpet extends LodgeCarpet {
  override readonly title = 'Trail map'

  override createGeometry() {
    return createTrailMapGeometry()
  }

  override createMaterial() {
    return new TrailMapMaterial
  }
}
