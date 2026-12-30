import type {Rail} from './Rail.ts'
import type {Material} from 'three/webgpu'

import {toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js'
import {BufferGeometry, ExtrudeGeometry, Float32BufferAttribute, Shape, Vector2} from 'three/webgpu'
import WoodMaterial, {timbers} from 'wood-materials'

import metal, {metalFinishes} from '#src/lib/materials/metals.ts'

import {turn} from './Rail.ts'

const reach = 88
const bend = 62
const inset = 165
const iron = {
  ...metalFinishes.balconyIron,
  title: 'Blued iron',
  color: 0x3E_3E_41,
  grain: {
    ...metalFinishes.balconyIron.grain,
    depth: 0.00006,
  },
}
/** a lighter or darker line of veneer, or the grip itself, by how far its strip of the section reaches from the crown, in millimeters */
type Strip = readonly [material: Material, from: number, to: number]
let strips: ReadonlyArray<Strip> | undefined
/** Steam-bent, French-polished sapele, with a boxwood string between two dark veneers let in down the crown. Its grain runs along the rail like that of the door casings, whose shader every wood along an axis shares, so none of the three compiles anything. */
function veneers(): ReadonlyArray<Strip> {
  const sapele = {
    timber: {
      ...timbers.sapele,
      color: timbers.sapele.color.with({
        light: 0xA6_58_2F,
        dark: 0x44_17_0B,
        ring: 0x47_1C_09,
      }),
      meander: 8,
      ringFineness: 1,
      rings: 288,
      pores: 0.8,
    },
    scale: 0.31,
    relief: 1.65,
    roughness: 0.34,
    gloss: 0.38,
    glossRoughness: 0.195,
  }
  const plain = (title: string, light: number, dark: number) => new WoodMaterial({
    ...sapele,
    title,
    timber: {
      ...sapele.timber,
      color: sapele.timber.color.with({
        light,
        dark,
        ring: dark,
      }),
    },
  }, {grain: 'x'})
  return [
    [plain('Boxwood string', 0xF5_C9_7C, 0xE0_B0_66), 0, 3.4],
    [plain('Ebony veneer', 0x20_0F_09, 0x1A_0C_07), 3.4, 5.8],
    [new WoodMaterial(sapele, {grain: 'x'}), 5.8, Infinity],
  ]
}
/** Half section, from the crown round the thumb hollow to the flat foot. */
const half = [[0, 30], [3.4, 29.9], [5.8, 29.7], [11, 29], [21, 26], [28, 21], [31, 16], [32, 10], [30, 3], [22, -5], [18, -14], [21, -24], [21, -27], [19, -30], [15, -31]]
const contour = [...half.toReversed().slice(0, -1).map(([z, y]) => [-z, y]), ...half].map(point => new Vector2(...point))
const distances = [0]
for (let i = 1; i < contour.length; i++) {
  distances.push(distances[i - 1] + contour[i].distanceTo(contour[i - 1]))
}
const section = contour.map((point, i) => {
  const tangent = contour[Math.min(i + 1, contour.length - 1)].clone().sub(contour[Math.max(0, i - 1)])
  const normal = new Vector2(-tangent.y, tangent.x)
  return {
    point,
    normal: normal.normalize(),
    across: distances[i] - distances[half.length - 1],
  }
})
// A sharp arris where the molded sides meet the underside.
const last = section.at(-1)!
const down = new Vector2(0, -1)
section.push({
  point: last.point,
  normal: down,
  across: last.across,
}, {
  point: contour[0],
  normal: down,
  across: last.across + 2 * last.point.x,
})
/** The Hallway’s and the solar hall’s handrails: a molded grip of polished sapele that rolls down into brass-trimmed iron sockets at either end, on cast knees. */
export default function crook(rail: Rail) {
  strips ??= veneers()
  for (const [material, from, to] of strips) {
    rail.add(material, bentwood(rail, from, to))
  }
  rail.solid(32, [inset, 0, reach], [rail.length - inset, 0, reach])
  for (const sign of [1, -1]) {
    // The returns end in sockets, bolted through to the wall rather than hanging free.
    const x = sign === 1 ? inset : rail.length - inset
    const y = -2 * bend
    const pin = x + sign * 23
    const bright = metal(metalFinishes.inlayBrass)
    shoe(rail, pin, y)
    rail.add(metal(iron), turn(10, [[8, 24], [17, 24], [23, 14], [75, 14]]).translate(pin, y, 0))
    rail.add(metal(iron), turn(20, [[-6, 0], [-6, 35], [-4, 38], [33, 38], [43, 34], [49, 25], [53, 12], [54, 0]]).rotateY(sign * Math.PI / 2).translate(x, y, reach))
    rail.add(bright, turn(20, [[-1, 37], [0, 40], [7, 40], [8, 37]]).rotateY(sign * Math.PI / 2).translate(x, y, reach))
    rail.add(bright, turn(12, [[33, 10], [38, 10], [41, 6], [41, 0]]).translate(x + sign * 22, y, reach))
    rail.solid(32, [x, 0, reach], [x - sign * 52, -30, reach], [x - sign * 52, -94, reach], [pin, y, reach])
  }
  for (const x of rail.supports) {
    bracket(rail, x)
  }
}
/** A single sweep all the way around both crooks. Unroll the grain in real meters, with the UV seam under the foot. */
function bentwood(rail: Rail, from: number, to: number) {
  const positions: Array<number> = []
  const normals: Array<number> = []
  const uvs: Array<number> = []
  const indices: Array<number> = []
  const [x, , z] = rail.flight.start
  const start = x * 4 + z
  const span = rail.length - inset * 2
  const width = section.length
  let station = 0
  const steps = 20
  for (const sign of [1, -1]) {
    for (let i = 0; i <= steps; i++, station++) {
      const angle = Math.PI * (sign === 1 ? i / steps - 1 : i / steps)
      const s = Math.sin(angle)
      const c = Math.cos(angle)
      const center = sign === 1 ? inset : rail.length - inset
      const along = start + ((sign === 1 ? 0 : span) + bend * angle) / 1000
      for (const {point, normal, across} of section) {
        positions.push(center + s * (bend + point.y), c * (bend + point.y) - bend, reach + point.x)
        normals.push(s * normal.y, c * normal.y, normal.x)
        uvs.push(along, across / 1000)
      }
      if (station > 0) {
        for (let j = 0; j < width - 1; j++) {
          const middle = Math.abs(section[j].across + section[j + 1].across) / 2
          if (j === contour.length - 1 || middle < from || middle > to) {
            continue
          }
          const a = (station - 1) * width + j
          const b = a + width
          indices.push(a, a + 1, b, b, a + 1, b + 1)
        }
      }
    }
  }
  const geometry = new BufferGeometry
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  return geometry
}
function shoe(rail: Rail, x: number, y: number) {
  const mount = metal(iron)
  const stud = metal(metalFinishes.inlayBrass)
  rail.add(mount, turn(8, [[-1, 38], [6, 38], [10, 34], [10, 0]]).scale(0.78, 1.65, 1).translate(x, y, 0))
  for (const sign of [-1, 1]) {
    rail.add(stud, turn(6, [[9, 6], [14, 6], [15, 4], [15, 0]]).translate(x, y + sign * 40, 0))
  }
}
let casting: BufferGeometry | undefined
/** The web of a knee, hollowed underneath, cast once for all of them. */
function knee() {
  if (!casting) {
    const web = new Shape
    web.moveTo(6, -145)
    web.bezierCurveTo(85, -129, 107, -101, 101, -36)
    web.lineTo(78, -36)
    web.bezierCurveTo(79, -83, 62, -99, 6, -96)
    web.closePath()
    casting = toCreasedNormals(new ExtrudeGeometry(web, {
      curveSegments: 9,
      depth: 14,
      bevelSize: 2,
      bevelThickness: 2,
      bevelSegments: 1,
    }), Math.PI / 6).translate(0, 0, -7).rotateY(-Math.PI / 2)
  }
  return casting.clone()
}
/** Cast knee with a brass lip beneath the saddle. */
function bracket(rail: Rail, x: number) {
  shoe(rail, x, -117)
  rail.add(metal(iron), knee().translate(x, 0, 0))
  rail.add(metal(iron), turn(8, [[-48, 0], [-48, 14], [-42, 15], [-39, 20], [-32, 20], [-29, 17], [-29, 0]]).scale(2.1, 1, 1).rotateX(-Math.PI / 2).translate(x, 0, reach))
  rail.add(metal(metalFinishes.inlayBrass), turn(8, [[-45, 14], [-44, 16], [-41, 16], [-40, 14]]).scale(2.1, 1, 1).rotateX(-Math.PI / 2).translate(x, 0, reach))
}
