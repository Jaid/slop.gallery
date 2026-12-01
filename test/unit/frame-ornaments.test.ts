import {describe, expect, test} from 'bun:test'

import {Mesh, MeshBasicMaterial, Raycaster, Vector3} from 'three/webgpu'

import {frameBack, frameTriangleBudget} from '../../src/frames/base/PortraitFrame.ts'
import {frames} from '../../src/frames/index.ts'
import {frameShapeAttribute, ornamentMember} from '../../src/frames/lib/frameGeometry.ts'
import {anatomy} from '../../src/frames/ossuary/skull.ts'

const budgets = [frameTriangleBudget, frameTriangleBudget * 4]
const front = new Vector3(0, 0, -1)
const probe = (mesh: Mesh, x: number, y: number, z = 1, direction = front) => {
  const ray = new Raycaster(new Vector3(x, y, z), direction)
  return ray.intersectObject(mesh)[0]
}
describe('frame relief', () => {
  for (const budget of budgets) {
    test(`Kumiko’s pierced corner shows the bed through the lattice and the edge of a slat from inside (${budget})`, () => {
      const mesh = new Mesh(frames.kumiko.createGeometry(1, 1, budget), new MeshBasicMaterial)
      // Inside the corner block, from where its inner edges meet. The joint on its diagonal and the triangular space beside it.
      const origin = 0.516
      const slat = probe(mesh, origin + 0.022, origin + 0.0223)
      const gap = probe(mesh, origin + 0.032, origin + 0.004)
      expect(slat.point.z - gap.point.z).toBeCloseTo(0.008, 5)
      const wall = probe(mesh, gap.point.x, gap.point.y, (slat.point.z + gap.point.z) / 2, new Vector3(0, 1, 0))
      expect(wall.distance).toBeLessThan(0.008)
      expect(wall.face!.normal.y).toBeLessThan(-0.5)
      mesh.geometry.dispose()
      mesh.material.dispose()
    })
    test(`Barbizon’s twin volutes stand proud with an open eye on either side of the miter (${budget})`, () => {
      const mesh = new Mesh(frames.barbizon.createGeometry(1, 1, budget), new MeshBasicMaterial)
      const shape = mesh.geometry.getAttribute(frameShapeAttribute)
      for (const side of [-1, 1]) {
        // In the cartouche’s coordinates: the center of the coil and a spot on its rolled edge. Reflect both over the diagonal for the other wing.
        const at = (u: number, v: number) => probe(mesh, 0.574 + (v + u * side) * Math.SQRT1_2, 0.574 + (v - u * side) * Math.SQRT1_2)
        const eye = at(0.073, -0.064)
        const curl = at(0.057, -0.064)
        expect(shape.getX(eye.face!.a)).toBeLessThan(ornamentMember)
        expect(shape.getX(curl.face!.a)).toBeGreaterThanOrEqual(ornamentMember)
        const bare = probe(mesh, 0.25, Math.max(curl.point.x, curl.point.y))
        expect(curl.point.z - bare.point.z).toBeGreaterThan(0.002)
      }
      mesh.geometry.dispose()
      mesh.material.dispose()
    })
    test(`Ossuary’s eye sockets sink behind the brow at the ivory shader’s landmarks (${budget})`, () => {
      const mesh = new Mesh(frames.ossuary.createGeometry(1, 1, budget), new MeshBasicMaterial)
      const {x, y} = anatomy.orbit
      const head = (u: number, v: number) => probe(mesh, 0.554 + u * 0.094, 0.554 + v * 0.094).point.z
      for (const side of [-1, 1]) {
        expect(head(side * x, y + 0.095) - head(side * x, y)).toBeGreaterThan(0.014)
      }
      mesh.geometry.dispose()
      mesh.material.dispose()
    })
  }
  for (const id of ['maw', 'ossuary'] as const) {
    test(`${id}’s moving pieces keep their shader pivots and kinds on the finer mesh`, () => {
      const frame = frames[id]
      const layouts = budgets.map(budget => {
        const geometry = frame.createGeometry(3, 1, budget)
        const {position, uv} = geometry.attributes
        const shape = geometry.getAttribute(frameShapeAttribute)
        // Only the enamel or skull group; the board also has an ornament index. Subtract the same rotated UV the shader does before moving a piece.
        const group = geometry.groups.find(({materialIndex}) => materialIndex === 1)!
        const roots = new Set<string>
        for (let i = group.start; i < group.start + group.count; i++) {
          const kind = shape.getX(i) - ornamentMember
          const angle = id === 'maw' ? -(kind % 4) * Math.PI / 2 : 0
          const x = position.getX(i) - uv.getX(i) * Math.cos(angle) + uv.getY(i) * Math.sin(angle)
          const y = position.getY(i) - uv.getX(i) * Math.sin(angle) - uv.getY(i) * Math.cos(angle)
          roots.add(`${kind}:${x.toFixed(5)}:${y.toFixed(5)}`)
        }
        expect(geometry.boundingBox!.max.z).toBeLessThanOrEqual(frame.front + 1e-6)
        expect(geometry.boundingBox!.min.z).toBeCloseTo(frameBack, 5)
        geometry.dispose()
        return roots
      })
      expect(layouts[1]).toEqual(layouts[0])
      if (id === 'ossuary') {
        expect(layouts[0].size).toBe(8) // a cranium and mandible at each of four pivots
      } else {
        const kinds = new Set([...layouts[0]].map(key => key.split(':')[0]))
        expect(kinds.size).toBe(8) // fangs and incisors on all four members
      }
    })
  }
})
