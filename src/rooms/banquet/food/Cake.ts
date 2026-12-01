import type {CurioShape} from '#src/lib/gallery/curios/base/Curio.ts'

import hsl from 'okhsl'
import {atan, attribute, color, mix, mx_noise_float, positionLocal} from 'three/tsl'
import {Color, MeshStandardNodeMaterial, QuadraticBezierCurve3, TubeGeometry, Vector3} from 'three/webgpu'

import {CurioModel} from '#src/lib/gallery/curios/base/Curio.ts'
import {mergeParts} from '#src/lib/geometry.ts'
import {heightNormal, line} from '#src/lib/materials/filters.ts'
import {studioEnvironment} from '#src/lib/materials/metal.ts'

import PlatedFood from './PlatedFood.ts'
import {tau, turned} from './surfaces.ts'

const cream = new Color(hsl.integer(85, 67, 93))
const rose = new Color(hsl.integer(13, 83, 73))
const cocoa = new Color(hsl.integer(39, 67, 40))
const upper = 0.168
const lower = 0.087
const glaze = (a: number) => 0.006 + 0.014 * (0.5 + 0.5 * Math.cos(6 * a + 0.4 * Math.sin(3 * a))) ** 2
/** Both tiers in one continuous skin; the scalloped lower edge of the white icing stands proud of each iced side. */
function tiers(detail: number) {
  return turned(42 * detail, [
    [0.074, upper, cream],
    [0.08, upper - 0.002, cream],
    [0.082, upper - 0.006, cream],
    a => [0.082, upper - 0.009 - glaze(a) * 0.8, cream],
    a => [0.079, upper - 0.01 - glaze(a) * 0.8, rose],
    [0.079, lower + 0.004, rose],
    [0.081, lower + 0.001, cream],
    [0.084, lower, cream],
    [0.12, lower, cream],
    [0.126, lower - 0.002, cream],
    [0.128, lower - 0.006, cream],
    a => [0.128, lower - 0.011 - glaze(a + 0.45), cream],
    a => [0.124, lower - 0.012 - glaze(a + 0.45), cocoa],
    [0.124, 0.002, cocoa],
    [0.122, 0, cocoa],
  ])
}
/** A twist of piped cream with six flutes that turn as the piping bag lifts. */
function rosette(detail: number) {
  return turned(12 * detail, [[0.008, 0.021], [0.016, 0.015], [0.021, 0.006], [0.019, 0]].map(([r, y]) => a => [r * (1 + 0.2 * Math.cos(6 * a - y * 120)), y, cream]))
}

export default class Cake extends PlatedFood {
  readonly id = 'cherry-cake'
  readonly mass = 1.8
  readonly reach = 0.29
  readonly shapes: ReadonlyArray<CurioShape> = [{
    kind: 'cylinder',
    radius: 0.126,
    height: lower,
    position: [0, lower / 2, 0],
    border: 0.004,
  }, {
    kind: 'cylinder',
    radius: 0.081,
    height: upper - lower,
    position: [0, (upper + lower) / 2, 0],
    border: 0.004,
  }, {
    // The light crown of cream and fruit, not the slender stalks above it.
    kind: 'cylinder',
    radius: 0.055,
    height: 0.045,
    border: 0.015,
    density: 0.45,
    position: [0, upper + 0.0225, 0],
  }]
  readonly title = 'Cherry jubilee cake'

  constructor() {
    super('cake')
  }

  createModel(detail = 1) {
    const icing = [tiers(detail)]
    const fruit = []
    const stalks = []
    const blush = new Color(hsl.integer(24, 95, 44))
    const red = new Color(hsl.integer(16, 96, 33))
    for (let i = 0; i < 3; i++) {
      const a = i * tau / 3 + 0.3
      const [x, z] = [Math.sin(a) * 0.041, Math.cos(a) * 0.041]
      icing.push(rosette(detail).rotateY(a).translate(x, upper - 0.0004, z))
      const y = upper + 0.032
      // Nearly round, with broad shoulders either side of the dimple that takes the stalk.
      fruit.push(turned(10 * detail, [[0.0022, 0.01], [0.007, 0.014], [0.012, 0.0125], [0.015, 0.001], [0.01, -0.012], [0.003, -0.0145]].map(([r, h]) => angle => [r * (1 + 0.04 * Math.cos(2 * angle)), h, red.clone().lerp(blush, 0.5 + 0.5 * Math.sin(angle + a))])).translate(x, y, z))
      const stem = new QuadraticBezierCurve3(new Vector3(x, y + 0.009, z), new Vector3(x + 0.004, y + 0.034, z), new Vector3(x - 0.019 * Math.cos(a), y + 0.041 + i * 0.002, z + 0.01 * Math.sin(a)))
      stalks.push(new TubeGeometry(stem, 4 * detail, 0.0012, 5 * detail, false))
    }
    const buttercream = new MeshStandardNodeMaterial({roughness: 0.62})
    const p = positionLocal
    const spatula = mx_noise_float(p.mul(240))
    // Fine piped swags on the pink upper tier, distinct from the soft, irregular edge of the poured icing.
    const swag = atan(p.x, p.z).mul(4).sin().abs().mul(0.01).add(p.y).sub(lower + 0.029)
    const thread = line(swag, 0.0015)
    const filling = line(p.y.sub(0.03), 0.0042)
    const sponge = p.y.smoothstep(0.05, 0.055).oneMinus().mul(filling.oneMinus())
    const crumb = mx_noise_float(p.mul(580)).smoothstep(0.25, 0.72)
    const base = mix(attribute<'vec3'>('color', 'vec3'), color(rose), filling)
    buttercream.colorNode = mix(base, color(cream), thread).mul(spatula.mul(0.08).add(1)).mul(sponge.mul(crumb).mul(-0.5).add(1))
    buttercream.roughnessNode = sponge.mul(0.25).add(0.42)
    buttercream.normalNode = heightNormal(spatula.mul(0.00006).add(thread.mul(0.00065)).sub(crumb.mul(sponge).mul(0.00023)))
    return new CurioModel([
      {
        name: 'iced-tiers',
        geometry: mergeParts(icing),
        material: buttercream,
      },
      {
        name: 'glace-cherries',
        geometry: mergeParts(fruit),
        material: new MeshStandardNodeMaterial({
          vertexColors: true,
          roughness: 0.17,
          envMap: studioEnvironment,
        }),
      },
      {
        name: 'cherry-stalks',
        geometry: mergeParts(stalks),
        material: new MeshStandardNodeMaterial({
          color: hsl.integer(87, 47, 33),
          roughness: 0.65,
        }),
      },
    ])
  }
}
