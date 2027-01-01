import type {BufferGeometry} from 'three/webgpu'

import {BoxGeometry, CylinderGeometry, ExtrudeGeometry, Path, Shape, Vector3} from 'three/webgpu'

import {rectanglePolygon} from '#src/lib/gallery/floorPolygons.ts'
import floorSlabGeometry from '#src/lib/gallery/floorSlabGeometry.ts'
import PolylineTubeGeometry from '#src/lib/gallery/railings/PolylineTubeGeometry.ts'
import salon from '#src/lib/gallery/salon.ts'
import salonArchBands from '#src/lib/gallery/salonArchBands.ts'
import {salonRosette} from '#src/lib/gallery/SalonLanternGeometry.ts'
import {salonMezzanine} from '#src/lib/gallery/salonMezzanine.ts'
import {insetPolygon, mergeParts} from '#src/lib/geometry.ts'

const {bounds, floorY, guard, rail, soffitY, well} = salonMezzanine
const foot = 0.14
const head = 0.88
/** A course following the eight sides of the well. Positive distances project into the well. */
const course = (inside: number, outside: number, bottom: number, height: number) => floorSlabGeometry(insetPolygon(well, outside), bottom, height, [insetPolygon(well, inside)])
/** A round handrail with the seam halfway along a straight run, so all eight corners miter. */
function handrail() {
  const path = rail.map(([x, z]) => new Vector3(x, floorY + guard.height, z))
  const middle = path[0].clone().lerp(path[1], 0.5)
  return new PolylineTubeGeometry([middle, ...path.slice(1), middle], 0.049, 12)
}
/** A cast hoop in each bay, held by the crossed braces. */
function hoop(radius: number) {
  const outline = new Shape
  outline.absarc(0, 0, radius + 0.014, 0, Math.PI * 2)
  const hole = new Path
  hole.absarc(0, 0, radius - 0.014, 0, Math.PI * 2, true)
  outline.holes.push(hole)
  const ring = new ExtrudeGeometry(outline, {
    bevelEnabled: false,
    depth: 0.032,
    curveSegments: 20,
  })
  return ring.translate(0, 0, -0.016)
}
/** The ironwork reads as a chain of wheels from downstairs. The little copies of the ceiling rosettes at their hubs face both ways. */
function guardParts(iron: Array<BufferGeometry>, gilt: Array<BufferGeometry>) {
  const center = floorY + (foot + head) / 2
  const rise = head - foot
  const wheel = hoop(rise / 2)
  const flower = salonRosette([0, 0], 0.115, 0).scale(1, 0.53, 1)
  const hub = mergeParts([
    new CylinderGeometry(0.085, 0.085, 0.046, 16).rotateX(Math.PI / 2),
    ...[-1, 1].map(side => flower.clone().rotateX(-side * Math.PI / 2).translate(0, 0, side * 0.021)),
  ])
  flower.dispose()
  for (let i = 1; i < rail.length; i++) {
    const [x, z] = rail[i - 1]
    const dx = rail[i][0] - x
    const dz = rail[i][1] - z
    const angle = Math.atan2(-dz, dx)
    const length = Math.hypot(dx, dz)
    const count = Math.round(length / 1.65)
    const span = length / count
    for (let j = 0; j < count; j++) {
      const at = (part: BufferGeometry, y: number, fraction = 0) => part.rotateY(angle).translate(x + dx * (j + fraction) / count, y, z + dz * (j + fraction) / count)
      // A single upright at each joint, including the turns.
      iron.push(at(new BoxGeometry(0.06, guard.height, 0.06), floorY + guard.height / 2))
      iron.push(at(new BoxGeometry(0.14, 0.09, 0.14), floorY + 0.045))
      for (const y of [0.105, 0.966]) {
        gilt.push(at(new BoxGeometry(0.102, 0.042, 0.102), floorY + y))
      }
      for (const side of [-1, 1]) {
        iron.push(at(new BoxGeometry(Math.hypot(span, rise), 0.027, 0.024).rotateZ(side * Math.atan2(rise, span)), center, 0.5))
      }
      iron.push(at(wheel.clone(), center, 0.5))
      gilt.push(at(hub.clone(), center, 0.5))
    }
  }
  wheel.dispose()
  hub.dispose()
}

/** The promenade, the plasterwork beneath it and the guard, batched by finish, in world meters. */
export default class MezzanineGeometry {
  readonly deck = floorSlabGeometry(bounds, soffitY, floorY - soffitY, [well])
  readonly gilt: BufferGeometry
  readonly iron: BufferGeometry
  readonly plaster: BufferGeometry

  constructor() {
    // Run the stucco ceiling all the way to the ground-floor walls, even under the meter of the Lobby’s deck over the window.
    const perimeter = rectanglePolygon(salon)
    const ceiling = salonMezzanine.plasterY
    this.plaster = mergeParts([
      floorSlabGeometry(perimeter, ceiling, soffitY - ceiling, [well]),
      floorSlabGeometry(insetPolygon(perimeter, 0.45), ceiling - 0.045, 0.045, [insetPolygon(perimeter, 0.57)]),
      course(-0.25, -0.37, ceiling - 0.045, 0.045),
      // A stepped lip on either side of the frieze.
      course(0.075, 0, floorY - 0.092, 0.071),
      course(0.04, 0, floorY - 0.14, 0.048),
      course(0.04, 0, ceiling + 0.044, 0.066),
      course(0.084, -0.12, ceiling - 0.032, 0.076),
    ])
    const iron: Array<BufferGeometry> = [foot, head].map(y => course(-guard.inset + 0.024, -guard.inset - 0.024, floorY + y - 0.024, 0.048))
    const gilt: Array<BufferGeometry> = [
      handrail(),
      salonArchBands(1),
      course(0.05, 0, floorY - 0.16, 0.02),
      course(0.05, 0, ceiling + 0.11, 0.02),
      course(-0.299, -0.321, ceiling - 0.053, 0.008),
      floorSlabGeometry(insetPolygon(perimeter, 0.499), ceiling - 0.053, 0.008, [insetPolygon(perimeter, 0.521)]),
    ]
    for (const corner of insetPolygon(perimeter, 1.49)) {
      gilt.push(salonRosette(corner, 0.42, ceiling))
    }
    guardParts(iron, gilt)
    this.iron = mergeParts(iron)
    this.gilt = mergeParts(gilt)
  }

  dispose() {
    this.deck.dispose()
    this.gilt.dispose()
    this.iron.dispose()
    this.plaster.dispose()
  }
}
