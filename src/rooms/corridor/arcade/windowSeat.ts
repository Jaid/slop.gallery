import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {CylinderGeometry, ExtrudeGeometry, Shape} from 'three/webgpu'

import {corridorArcade as hall} from '#src/lib/gallery/corridor.ts'
import {withWoodGrain} from '#src/lib/gallery/woodGrain.ts'

/** A short walnut window seat under the west rose. Four boards round off at the ends like a leaf blade; two cast brackets spring out of the tiled dado without feet in the aisle. */
export default function windowSeat() {
  const wall = hall.x - hall.radius
  const z = hall.bays[hall.middle].center
  const top = hall.floor + 0.46
  const slats = Array.from({length: 4}, (_, i) => {
    const slat = new RoundedBoxGeometry(0.081, 0.042, 2.45 - i * i * 0.026, 1, 0.012)
    return withWoodGrain(slat, (x, y, along) => [along, x + y * 0.45], i).translate(wall + 0.056 + i * 0.09, top - 0.021, z)
  })
  const bracket = new Shape
  bracket.moveTo(-0.005, -0.042)
  bracket.lineTo(0.347, -0.042)
  bracket.bezierCurveTo(0.347, -0.122, 0.192, -0.087, 0.125, -0.163)
  bracket.bezierCurveTo(0.063, -0.236, 0.072, -0.305, -0.005, -0.315)
  bracket.closePath()
  const casting = (shape: Shape, depth: number, along: number, y: number) => {
    const part = new ExtrudeGeometry(shape, {
      bevelEnabled: false,
      curveSegments: 10,
      depth,
    })
    return part.translate(wall, y, z + along - depth / 2)
  }
  const supports = [-0.84, 0.84].map(along => casting(bracket, 0.046, along, top))
  const pins = [-0.84, 0.84].flatMap(along => slats.map((_, i) => {
    const pin = new CylinderGeometry(0.008, 0.009, 0.003, 10)
    return pin.translate(wall + 0.056 + i * 0.09, top, z + along)
  }))
  // A low raked back and open cast-iron elbows distinguish the seat from the glazing’s shelf above it.
  for (const [i, y] of [0.66, 0.775].entries()) {
    const stave = new RoundedBoxGeometry(0.034, 0.091, 2.25 - i * 0.08, 1, 0.012)
    slats.push(withWoodGrain(stave, (x, level, along) => [along, x + level], i + 4).rotateZ(0.12).translate(wall + 0.066 - i * 0.014, hall.floor + y, z))
  }
  const arm = new Shape
  arm.moveTo(0.018, 0.446)
  arm.lineTo(0.018, 0.823)
  arm.quadraticCurveTo(0.07, 0.838, 0.087, 0.747)
  arm.bezierCurveTo(0.112, 0.63, 0.259, 0.666, 0.307, 0.623)
  arm.quadraticCurveTo(0.343, 0.595, 0.319, 0.447)
  arm.lineTo(0.291, 0.447)
  arm.quadraticCurveTo(0.304, 0.604, 0.271, 0.604)
  arm.quadraticCurveTo(0.14, 0.605, 0.081, 0.642)
  arm.lineTo(0.065, 0.446)
  arm.closePath()
  for (const along of [-1.05, 1.05]) {
    supports.push(casting(arm, 0.035, along, hall.floor))
  }
  return {
    slats,
    supports,
    pins,
  }
}
