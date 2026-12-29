import type {PickupShape} from '#src/lib/gallery/pickups/Pickup.ts'
import type {Vec3} from 'math'

import {lerp} from 'math'
import {attribute, mix, mx_noise_float, positionGeometry} from 'three/tsl'
import {MeshPhysicalNodeMaterial, MeshStandardNodeMaterial} from 'three/webgpu'

import {ring} from '#src/lib/gallery/curios/lattice.ts'
import {roundedBox} from '#src/lib/gallery/lodgeInterior/place.ts'
import disc from '#src/lib/gallery/pickups/disc.ts'
import {PickupModel} from '#src/lib/gallery/pickups/Pickup.ts'
import {mergeParts} from '#src/lib/geometry.ts'
import {heightNormal, visibleDetail} from '#src/lib/materials/filters.ts'
import {studioEnvironment} from '#src/lib/materials/studio.ts'

import Dish from '../base/Dish.ts'
import {coloredLattice, linearColor} from '../lib/pigment.ts'

const thickness = 0.019
const layers = 4
const top = layers * thickness
const toasted = linearColor(0xD8_96_47)
const batter = linearColor(0xF6_D7_97)
const griddle = linearColor(0xBC_72_30)
/** A ladleful of batter spreads a little differently each time. */
function edge(i: number, a: number) {
  return (0.112 - 0.0014 * i) * (1 + 0.024 * Math.sin(3 * a + 1.8 * i) + 0.016 * Math.sin(5 * a - i) + 0.009 * Math.cos(9 * a + i))
}
function onCake(i: number, a: number, radius: number, y: number): Vec3 {
  return [0.0025 * Math.sin(2 * i) + radius * Math.sin(a), y, 0.002 * Math.cos(3 * i) + radius * Math.cos(a)]
}
// A single skin pinches in between layers: no coplanar caps inside the stack. The syrup follows these very same contours.
const last = layers - 1
const section = (i: number, r: number, h: number, pigment: Vec3) => ({
  i,
  r,
  y: (i + h) * thickness,
  pigment,
})
const layersProfile = Array.from({length: layers}, (_, j) => {
  const i = last - j
  return [section(i, 0.924, 1, i === last ? toasted : griddle), section(i, 0.977, 0.92, toasted), section(i, 1, 0.63, batter), section(i, 0.995, 0.31, batter), section(i, 0.964, 0.09, griddle)]
}).flat()
const profile = [...layersProfile, section(0, 0.923, 0, griddle)]
const ripple = (a: number) => 0.0007 * Math.sin(4 * a + 0.8) + 0.00055 * Math.cos(7 * a)
function onRim({i, r, y}: typeof profile[number], a: number): Vec3 {
  return onCake(i, a, r * edge(i, a), y + Math.min(1, y / thickness) * ripple(a))
}
function stack(detail: number) {
  return coloredLattice(profile.map(s => ring(28 * detail, a => ({
    position: onRim(s, a),
    values: s.pigment,
  }))), {
    position: onCake(last, 0, 0, top + 0.0008),
    values: toasted,
  }, {
    position: onCake(0, 0, 0, 0),
    values: griddle,
  })
}
const spills = [{
  angle: 0.28,
  length: 0.052,
  width: 0.009,
}, {
  angle: -1.09,
  length: 0.031,
  width: 0.007,
}, {
  angle: 2.7,
  length: 0.07,
  width: 0.011,
}]
const maple = linearColor(0x79_35_0C)
const honey = linearColor(0xAA_5F_21)
/** A puddle spreads from under the butter into three narrow tongues. Only those tongues go over the rim. */
function syrup(detail: number) {
  const puddle = (angle: number) => {
    const tongue = Math.max(...spills.map(spill => Math.exp((Math.cos(angle - spill.angle) - 1) * 23)))
    const pool = 0.57 + 0.1 * Math.sin(3 * angle) + 0.07 * Math.cos(5 * angle + 1)
    return edge(last, angle) * lerp(pool, 0.974, tongue)
  }
  const rows = [[0.81, 0.0033, maple], [0.976, 0.0025, maple], [1, 0.0008, honey]] as const
  const pool = coloredLattice(rows.map(([r, y, pigment]) => ring(50 * detail, a => ({
    position: onCake(last, a, r * puddle(a), top + y + r * ripple(a)),
    values: pigment,
  }))), {
    position: onCake(last, 0, 0, top + 0.0043),
    values: maple,
  })
  const drips = spills.map(({angle, length, width}) => {
    // Flatten a stream against each folded edge of the stack, with a rounder bead where it stops.
    const stream = (s: typeof profile[number], halfWidth: number, bulge: number) => {
      const a = angle + (top - s.y) * 1.6
      return ring(5 * detail, u => {
        const heading = a + halfWidth / edge(s.i, a) * Math.sin(u)
        const [x, y, z] = onRim(s, heading)
        const film = (0.25 + 0.75 * Math.cos(u)) * bulge
        return {
          position: [x + film * Math.sin(heading), y, z + film * Math.cos(heading)],
          values: honey,
        }
      })
    }
    const endY = top - length
    const ledges = profile.filter(s => s.y > endY + 0.004)
    const path = ledges.map(s => stream(s, width * (0.89 - (top - s.y) / length * 0.59), 0.0031))
    const bottom = profile.find(s => s.y <= endY)!
    const end = {
      ...bottom,
      y: endY,
    }
    path.push(stream({
      ...end,
      y: endY + 0.0025,
    }, width * 0.46, 0.0038), stream(end, width * 0.23, 0.0028))
    return coloredLattice(path, undefined, {
      position: onRim({
        ...end,
        y: endY - 0.0014,
      }, angle + length * 1.6),
      values: honey,
    })
  })
  return mergeParts([pool, ...drips])
}
const butter = {
  kind: 'box',
  size: [0.048, 0.013, 0.039],
  position: [-0.012, top + 0.0085, 0.006],
  rotation: [0, -0.31, 0],
  border: 0.0045,
} as const satisfies PickupShape

export default class Pancakes extends Dish {
  readonly id = 'pancakes'
  readonly mass = 0.36
  readonly reach = 0.23
  readonly scales = [0.7, 1, 1.4] as const
  readonly shapes: ReadonlyArray<PickupShape> = [...disc(0.111, top, 0.008), butter]
  readonly title = 'Buttermilk pancakes with maple syrup'

  createModel(detail = 1) {
    const cooked = new MeshStandardNodeMaterial({roughness: 0.86})
    const p = positionGeometry
    const bubbles = mx_noise_float(p.mul(740)).smoothstep(0.35, 0.64).mul(visibleDetail(p.fwidth().length(), 0.003))
    const lace = mx_noise_float(p.mul(111)).add(mx_noise_float(p.mul(375)).mul(0.61)).smoothstep(-0.44, 0.53)
    cooked.colorNode = attribute<'vec3'>('color', 'vec3').mul(mix(0.78, 1.13, lace)).mul(bubbles.mul(-0.2).add(1))
    cooked.normalNode = heightNormal(bubbles.mul(-0.00022).add(lace.mul(0.00032)))
    const glaze = new MeshPhysicalNodeMaterial({
      roughness: 0.2,
      clearcoat: 1,
      clearcoatRoughness: 0.09,
      envMap: studioEnvironment,
      envMapIntensity: 0.68,
    })
    glaze.envMapRotation.x = Math.PI
    // The browning beneath still shows through the shallower amber film. Opaque shaded geometry avoids a transmission pass.
    glaze.colorNode = attribute<'vec3'>('color', 'vec3').mul(lace.mul(0.28).add(0.75))
    glaze.normalNode = heightNormal(mx_noise_float(p.mul(66)).mul(0.00027))
    return new PickupModel([
      {
        name: 'pancake-stack',
        geometry: stack(detail),
        material: cooked,
      },
      {
        name: 'maple-syrup',
        geometry: syrup(detail),
        material: glaze,
      },
      {
        name: 'butter',
        geometry: mergeParts([roundedBox([...butter.size], butter.border, detail).rotateY(butter.rotation[1]).translate(...butter.position)]),
        material: new MeshStandardNodeMaterial({
          color: 0xFF_DC_73,
          roughness: 0.26,
        }),
      },
    ])
  }
}
