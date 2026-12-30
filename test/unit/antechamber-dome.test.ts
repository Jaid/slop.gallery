import {expect, test} from 'bun:test'

import {MeshBVH} from 'three-mesh-bvh'
import {DoubleSide, Ray, Vector3} from 'three/webgpu'

import garden from '../../src/components/AntechamberDome/garden/index.ts'
import Vault, {oculus, rise} from '../../src/components/AntechamberDome/Vault.ts'
import {antechamberSize} from '../../src/lib/gallery/antechamber.ts'
import dome, {antechamberDomeCrownY} from '../../src/lib/gallery/antechamberDome.ts'
import {roomClearHeight, rooms} from './fixtures/gallery.ts'
import {collapsedTriangles} from './fixtures/geometry.ts'

const antechamber = rooms.find(room => room.id === 'antechamber')!
test('the dome springs from the top of the ceiling slab and stays inside the walls', () => {
  expect(dome.springY).toBeCloseTo(antechamber.height - 0.02 + 0.09, 9)
  expect(dome.radius).toBeLessThan(antechamber.size[0] / 2 - 0.105)
  expect(roomClearHeight(antechamber)).toBeCloseTo(antechamberDomeCrownY - antechamber.floorY, 9)
})
test('the whole vault stays inside the hemisphere, with real openings and no daylight between glass and plaster', () => {
  const vault = new Vault(garden)
  vault.slab(antechamberSize)
  garden.build(vault)
  const parts = [vault.plaster.finish(), vault.brass.finish(), vault.panes.finish()]
  try {
    const p = new Vector3
    for (const part of parts) {
      expect(collapsedTriangles(part)).toBe(0)
      for (const attribute of Object.values(part.attributes)) {
        expect(attribute.array.every(Number.isFinite)).toBe(true)
      }
      const positions = part.getAttribute('position')
      let reach = 0
      for (let i = 0; i < positions.count; i++) {
        p.fromBufferAttribute(positions, i)
        if (p.y > 0) {
          reach = Math.max(reach, p.length())
        }
      }
      expect(reach).toBeLessThanOrEqual(dome.radius + 1e-6)
    }
    const [shell, brass, panes] = parts.map(part => new MeshBVH(part))
    const ray = new Ray
    const samples = 2048
    let clear = 0
    let glazed = 0
    let leaks = 0
    for (let i = 0; i < samples; i++) {
      // Sample equal areas of the oculus and equal solid angles over the shell below it.
      const angle = Math.PI * (3 - Math.sqrt(5)) * i
      const t = (i + 0.5) / samples
      const r = oculus * Math.sqrt(t)
      ray.origin.set(r * Math.cos(angle), 0, r * Math.sin(angle))
      ray.direction.set(0, 1, 0)
      if (!shell.raycastFirst(ray, DoubleSide) && !brass.raycastFirst(ray, DoubleSide) && !panes.raycastFirst(ray, DoubleSide)) {
        clear++
      }
      const y = t * (rise / dome.radius - 0.01)
      const radial = Math.sqrt(1 - y * y)
      ray.origin.set(0, 0, 0)
      ray.direction.set(radial * Math.cos(angle), y, radial * Math.sin(angle))
      if (!shell.raycastFirst(ray, DoubleSide)) {
        if (panes.raycastFirst(ray, DoubleSide)) {
          glazed++
        } else {
          leaks++
        }
      }
    }
    expect(leaks).toBe(0)
      // Enough of it is open for the daylight the room lives off.
    expect(clear / samples).toBeWithin(0.13, 0.22)
    expect(glazed / samples).toBeWithin(0.17, 0.28)
  } finally {
    for (const part of parts) {
      part.dispose()
    }
  }
})
