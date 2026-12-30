import {describe, expect, test} from 'bun:test'

import {MeshBVH} from 'three-mesh-bvh'
import {Matrix4, Ray, Vector3} from 'three/webgpu'

import furnish, {furnitureGeometry} from '../../src/components/IronTable/furnish.ts'
import {alchemySink, machineBody, workbench, workbenchPivot, workbenchYawLimit} from '../../src/lib/gallery/alchemy/alchemyMachine.ts'
import MachineBodyGeometry from '../../src/lib/gallery/alchemy/MachineBodyGeometry.ts'
import PipeGeometry from '../../src/lib/gallery/alchemy/PipeGeometry.ts'
import SinkGeometry from '../../src/lib/gallery/alchemy/SinkGeometry.ts'
import WorkbenchGeometry from '../../src/lib/gallery/alchemy/WorkbenchGeometry.ts'
import {forgeTable} from '../../src/lib/gallery/forge.ts'
import {triangleCount} from '../../src/lib/geometry.ts'

describe('the soapstone tables of the Forge', () => {
  for (const table of [forgeTable, workbench]) {
    test(`the ${table === forgeTable ? 'row table' : 'bench'} keeps the slab’s envelope and stands on the floor`, () => {
      const original = table === workbench ? new WorkbenchGeometry : undefined
      const {top, frame} = furnitureGeometry(table, original?.holes)
      try {
        top.computeBoundingBox()
        const {min, max} = top.boundingBox!
        expect(max.y).toBeCloseTo(table.height, 6)
        expect(min.y).toBeCloseTo(table.height - table.top, 6)
        expect(max.x - min.x).toBeCloseTo(table.length, 6)
        expect(max.z - min.z).toBeCloseTo(table.depth, 6)
        expect(frame.boundingBox!.min.y).toBeCloseTo(0, 6)
        expect(frame.boundingBox!.max.y).toBeCloseTo(min.y, 6)
        expect(triangleCount(top) + triangleCount(frame)).toBeLessThan(5000)
      } finally {
        top.dispose()
        frame.dispose()
        original?.dispose()
      }
    })
  }
  test('all of them share their two materials, each cut from another part of the block to its own size', () => {
    const [row, bench] = [furnish(forgeTable, 1), furnish(workbench, 2)]
    try {
      expect(bench.stone).toBe(row.stone)
      expect(bench.iron).toBe(row.iron)
      expect(bench.cut.offset).not.toEqual(row.cut.offset)
      for (const [table, {cut: {size}}] of [[forgeTable, row], [workbench, bench]] as const) {
        expect(size.toArray()).toEqual([table.length, table.height, table.depth])
      }
    } finally {
      row.dispose()
      bench.dispose()
    }
  })
  test('the sink opens through the slab and the moving bench clears the fixed metalwork', () => {
    const original = new WorkbenchGeometry
    const {top, frame} = furnitureGeometry(workbench, original.holes)
    const sink = new SinkGeometry
    const body = new MachineBodyGeometry
    const pipe = new PipeGeometry
    try {
      const slab = new MeshBVH(top)
      const [x, y, z] = workbenchPivot
      const down = new Vector3(0, -1, 0)
      expect(slab.raycastFirst(new Ray(new Vector3(x, y + 1, z), down))).toBeNull()
      expect(slab.raycastFirst(new Ray(new Vector3(x + alchemySink.radius + 0.04, y + 1, z), down))?.distance).toBeCloseTo(1, 6)
      // Put the static parts in the sink’s frame, then swing them through the bench’s frame to both joint limits.
      const [sx, sy, sz] = alchemySink.center
      const [bx, bz] = machineBody.center
      const fixed = [sink.metal, body.brass.translate(bx - sx, -sy, bz - sz), body.iron.translate(bx - sx, -sy, bz - sz), pipe.pipe.translate(-sx, -sy, -sz)]
      for (const part of fixed) {
        part.boundsTree = new MeshBVH(part)
      }
      const iron = new MeshBVH(frame)
      for (const yaw of [-workbenchYawLimit, 0, workbenchYawLimit]) {
        const pose = new Matrix4
        pose.makeRotationY(yaw).setPosition(x, y, z)
        for (const part of fixed) {
          expect(slab.intersectsGeometry(part, pose)).toBe(false)
          expect(iron.intersectsGeometry(part, pose)).toBe(false)
        }
      }
    } finally {
      for (const part of [original, top, frame, sink, body, pipe]) {
        part.dispose()
      }
    }
  })
})
