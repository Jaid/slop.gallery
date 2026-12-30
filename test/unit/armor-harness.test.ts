import {afterAll, describe, expect, test} from 'bun:test'

import {DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3} from 'three/webgpu'

import {harness, milan, temperHelmet} from '../../src/lib/gallery/armor/index.ts'
import {gorgetBorderReach} from '../../src/lib/gallery/curios/helmet/Helmet.ts'
import {helmet} from '../../src/lib/gallery/curios/index.ts'
import {suitOfArmor, suitOfArmorBoxes} from '../../src/lib/gallery/suitOfArmor.ts'
import {leastTriangleArea, triangleCount} from '../../src/lib/geometry.ts'

const {collar, mass} = suitOfArmor
const material = new MeshBasicMaterial({side: DoubleSide})
const pickup = helmet.createModel()
const helmetSteel = pickup.parts[0].geometry
const worn = new Mesh(helmetSteel, material)
worn.position.y = collar
worn.updateMatrixWorld()
afterAll(() => {
  material.dispose()
  pickup.dispose()
})
describe('the harness of the Bastion’s suit of armor', () => {
  const geometry = harness(milan, gorgetBorderReach)
  const position = geometry.getAttribute('position')
  const suit = new Mesh(geometry, material)
  afterAll(() => geometry.dispose())
  test('one indexed suit, no collapsed triangles and a finish for every vertex', () => {
    expect(triangleCount(geometry)).toBeLessThan(60_000)
    for (const name of ['position', 'normal', 'alloy', 'treatment']) {
      const attribute = geometry.getAttribute(name)
      expect(attribute.count).toBe(position.count)
      expect(attribute.array.every(Number.isFinite)).toBe(true)
    }
    const corners = geometry.index!
    const [a, b, c] = [new Vector3, new Vector3, new Vector3]
    let smallest = Infinity
    for (let i = 0; i < corners.count; i += 3) {
      a.fromBufferAttribute(position, corners.getX(i))
      b.fromBufferAttribute(position, corners.getX(i + 1))
      c.fromBufferAttribute(position, corners.getX(i + 2))
      smallest = Math.min(smallest, b.sub(a).cross(c.sub(a)).length() / 2)
    }
    expect(smallest).toBeGreaterThan(leastTriangleArea)
  })
  test('the original helmet lies just above its seat all round without touching the pauldrons or neck', () => {
    const loose = helmetSteel.clone()
    const finish = temperHelmet(loose, milan.palette)
    try {
      expect(loose.getAttribute('position').array).toEqual(helmetSteel.getAttribute('position').array)
      expect(loose.index!.array).toEqual(helmetSteel.index!.array)
      expect(loose.getAttribute('alloy').count).toBe(helmetSteel.getAttribute('position').count)
      expect(loose.getAttribute('treatment').array.every(Number.isFinite)).toBe(true)
    } finally {
      finish.dispose()
      loose.dispose()
    }
    const ray = new Raycaster
    const positionPoint = new Vector3
    const direction = new Vector3
    for (let a = -180; a < 180; a += 7.5) {
      const r = gorgetBorderReach(a) - 0.002
      const radians = a * Math.PI / 180
      ray.set(new Vector3(r * Math.sin(radians), collar + 0.05, r * Math.cos(radians)), new Vector3(0, -1, 0))
      const [seat] = ray.intersectObject(suit)
      expect(seat.point.y).toBeLessThan(collar)
      expect(seat.point.y).toBeGreaterThan(collar - 0.004)
    }
    for (let i = 0; i < position.count; i++) {
      const p = positionPoint.fromBufferAttribute(position, i)
      if (p.y < collar) {
        continue
      }
      ray.set(new Vector3(0, p.y, 0), direction.set(p.x, 0, p.z).normalize())
      const [hit] = ray.intersectObject(worn)
      const clearance = hit.distance - Math.hypot(p.x, p.z)
      expect(clearance > 0.003 || clearance < -0.01).toBe(true)
    }
  })
  test('the same mass and footprint upright, with the breast and sabatons supporting the fallen suit', () => {
    const boxes = suitOfArmorBoxes
    expect(boxes.reduce((sum, box) => sum + box.mass, 0)).toBe(mass)
    expect(Math.max(...boxes.map(box => box.to[1]))).toBeLessThan(collar)
    const {min, max} = geometry.boundingBox!
    expect(min.y).toBe(0)
    expect(max.y).toBeLessThan(collar + 0.035)
    expect(Math.max(-min.x, max.x)).toBeLessThan(0.38)
    expect(-min.z).toBeLessThan(0.2)
    // Distance to the flags in a face-down fall, measured against the plane joining the two frontmost contacts.
    const breast = boxes.find(box => box.name === 'breast')!
    const toe = boxes.find(box => box.name === 'left-toe')!
    const slope = (breast.to[2] - toe.to[2]) / (breast.to[1] - toe.to[1])
    let chestGap = Infinity
    let footGap = Infinity
    for (let i = 0; i < position.count; i++) {
      const y = position.getY(i)
      const gap = toe.to[2] + slope * (y - toe.to[1]) - position.getZ(i)
      if (y < 0.1) {
        footGap = Math.min(footGap, gap)
      } else {
        chestGap = Math.min(chestGap, gap)
      }
    }
    expect(Math.abs(chestGap)).toBeLessThan(0.005)
    expect(Math.abs(footGap)).toBeLessThan(0.005)
  })
})
