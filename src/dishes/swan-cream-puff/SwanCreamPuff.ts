import type {PickupShape} from '#src/lib/gallery/pickups/Pickup.ts'

import {easing} from 'math/time'
import {CatmullRomCurve3, SphereGeometry, Vector3} from 'three/webgpu'

import {ring} from '#src/lib/gallery/curios/lattice.ts'
import {PickupModel} from '#src/lib/gallery/pickups/Pickup.ts'
import {mergeParts} from '#src/lib/geometry.ts'

import Dish from '../base/Dish.ts'
import {coat, finish, mixFinish, point, skin, spindle} from '../lib/foodFinish.ts'
import FoodMaterial from '../lib/FoodMaterial.ts'

const crust = finish(0xC0_7B_36, 0.8)
const blond = finish(0xF1_BC_6C, 0.72)
const crumb = finish(0xF3_D4_A0, 0.83)
const sugar = finish(0xFF_EF_D6, 0.8)
const vanilla = finish(0xFF_F5_DF, 0.32)
const custard = finish(0xFF_E3_B4, 0.34)
const caramel = finish(0xB3_62_22, 0.24)
const chocolate = finish(0x43_24_1D, 0.27)
/** The bottom of the split choux bun: a little boat with a torn, pale cut edge. */
function boat(detail: number) {
  const profile = [[0.85, 0.043, crumb], [0.98, 0.046, blond], [1, 0.034, crust], [0.96, 0.021, blond], [0.76, 0.007, crust], [0.54, 0, blond]] as const
  return skin(profile.map(([r, y, color]) => ring(22 * detail, a => {
    const pleat = 1 + 0.033 * Math.cos(9 * a + y * 60) + 0.02 * Math.sin(5 * a)
    return point(0.008 + 0.089 * r * pleat * Math.sin(a), y * (1 + 0.05 * Math.cos(9 * a)), 0.056 * r * pleat * Math.cos(a) * (1 - 0.15 * Math.sin(a)), color)
  })), point(0, 0.044, 0, crumb), point(0, 0.002, 0, crust))
}
/** The bun’s lid, cut lengthwise into wings and set back into the cream. Craggy and toasted outside, pale and hollow inside. */
function wing(side: number, detail: number) {
  return spindle(11 * detail, 12 * detail, (t, a) => {
    const span = Math.sin(Math.PI * t)
    const along = easing.sineInOut(t)
    const outside = -side * Math.sin(a)
    const pleat = 0.5 + 0.5 * Math.cos(4 * a + 8 * t + 0.5 * Math.sin(9 * t))
    const vane = 0.028 * span * Math.cos(a) * (1 + 0.12 * pleat)
    const thickness = 0.018 * span * (outside < 0 ? 0.32 - 0.57 * outside ** 2 : 1 + 0.19 * pleat)
    const baked = mixFinish(crust, blond, pleat)
    const dust = Math.max(0, Math.cos(a)) ** 3 * (0.25 + 0.25 * Math.cos(t * 19))
    return point(-0.068 + 0.184 * along, 0.044 + 0.073 * along ** 1.45 + vane, side * (0.032 + 0.014 * span + 0.029 * along + 0.72 * vane) - Math.sin(a) * thickness, mixFinish(outside < 0 ? crumb : baked, sugar, dust))
  })
}
/** One pull of a five-tooth star nozzle. The folds twist into a peak as the piping bag lifts away. */
function cream(x: number, z: number, radius: number, height: number, twist: number, detail: number) {
  const profile = [[0.19, 0.93], [0.46, 0.78], [0.81, 0.61], [0.98, 0.42], [1, 0.23], [0.77, 0]] as const
  const base = 0.039
  return skin(profile.map(([r, y]) => ring(20 * detail, a => {
    const fold = 0.5 + 0.5 * Math.cos(5 * a)
    const angle = a + twist + 0.86 * y
    const reach = radius * r * (0.76 + 0.24 * fold)
    return point(x + 0.01 * y ** 2 + reach * Math.sin(angle), base + y * height, z + reach * Math.cos(angle), mixFinish(custard, vanilla, 0.4 + 0.6 * fold))
  })), point(x + 0.014, base + height, z + 0.003, vanilla), point(x, base, z, custard))
}
/** One unbroken stroke of piped choux from the breast around the S bend to the head and caramel-tipped bill. */
function neck(detail: number) {
  // x, height and nozzle radius along the stroke, all in meters. The head swells out of the neck rather than sitting on it like a bead.
  const path = new CatmullRomCurve3([
    [-0.047, 0.041, 0.023],
    [-0.079, 0.054, 0.018],
    [-0.106, 0.075, 0.012],
    [-0.106, 0.099, 0.0093],
    [-0.087, 0.133, 0.0082],
    [-0.081, 0.157, 0.0086],
    [-0.089, 0.174, 0.012],
    [-0.106, 0.177, 0.013],
    [-0.118, 0.171, 0.0092],
    [-0.126, 0.165, 0.0058],
    [-0.14, 0.157, 0.0012],
  ].map(p => new Vector3(...p)))
  const steps = 26 * detail
  const rows = Array.from({length: steps + 1}, (_, i) => {
    const t = i / steps
    const {x, y, z: radius} = path.getPoint(t)
    const tangent = path.getTangent(t)
    const length = Math.hypot(tangent.x, tangent.y)
    return ring(9 * detail, a => {
      const ridge = (1 + Math.cos(4 * a + 5 * t)) / 2
      const r = radius * (0.96 + 0.09 * ridge)
      return point(x - r * Math.sin(a) * tangent.y / length, y + r * Math.sin(a) * tangent.x / length, r * Math.cos(a), t > 0.81 ? caramel : mixFinish(blond, crust, 0.38 + 0.42 * ridge))
    })
  })
  return skin(rows, point(-0.046, 0.04, 0, crust), point(-0.142, 0.156, 0, caramel))
}
export default class SwanCreamPuff extends Dish {
  readonly id = 'swan-cream-puff'
  readonly mass = 0.18
  readonly reach = 0.25
  readonly scales = [0.6, 1, 1.5] as const
  readonly shapes: ReadonlyArray<PickupShape> = [
    // Two rounded shoulders give the oval bun a short, stable contact on either side of a floor seam.
    ...[-0.037, 0.041].map((x): PickupShape => ({
      kind: 'cylinder',
      height: 0.084,
      radius: 0.05,
      position: [x, 0.042, 0],
      border: 0.014,
    })),
    {
      kind: 'box',
      size: [0.037, 0.133, 0.033],
      position: [-0.094, 0.117, 0],
      border: 0.012,
      density: 0.4,
    },
    {
      kind: 'box',
      size: [0.051, 0.021, 0.023],
      position: [-0.112, 0.17, 0],
      border: 0.008,
      density: 0.4,
    },
  ]
  readonly title = 'Swan cream puff'

  createModel(detail = 1) {
    const eyes = [-1, 1].map(side => {
      const bead = new SphereGeometry(0.0026, 7 * detail, 4 * detail)
      return coat(bead.translate(-0.109, 0.18, side * 0.0116), chocolate)
    })
    const geometry = mergeParts([boat(detail), ...[-1, 1].map(side => wing(side, detail)), neck(detail), ...eyes, cream(-0.047, 0, 0.043, 0.053, 0.3, detail), cream(0.005, 0.003, 0.049, 0.062, 0.7, detail), cream(0.059, -0.001, 0.043, 0.051, 0, detail)])
    return new PickupModel([{
      name: 'swan-cream-puff',
      geometry,
      material: new FoodMaterial,
    }])
  }
}
