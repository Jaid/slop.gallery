import {describe, expect, test} from 'bun:test'

import {frameDetail, frameTriangleBudget} from '../../src/frames/base/PortraitFrame.ts'
import {head, profile, skullTurn} from '../../src/frames/ossuary/OssuaryFrame.ts'
import {anatomy, skull} from '../../src/frames/ossuary/skull.ts'
import {graphicsProfiles} from '../../src/lib/rendering/graphicsMode.ts'

/** the corners the skulls sit on, by which way out past the opening their own x and y point */
const corners = [[1, 1], [1, -1], [-1, -1], [-1, 1]] as const
/** how far below the moulding’s face the skull’s edge must stay, in meters */
const buried = 0.004
/** Whether a point of a skull in its own coordinates, its foot at 0, lies within a socket or the nasal hole, by their outlines in `anatomy`. */
function inHollow(x: number, y: number) {
  const [u, v] = [x / head.height, y / head.height]
  const {orbit, nose} = anatomy
  return Math.hypot((Math.abs(u) - orbit.x) / orbit.halfWidth, (v - orbit.y) / orbit.halfHeight) < 1 || Math.hypot(u / nose.bottom, (v - nose.y) / nose.halfHeight) < 1
}
/** The point turned like the skull’s vertex stage turns it, see `turning` in OssuaryFrame.ts: cocked, raised or lowered, then turned to the side, about its pivot. */
function turn([x, y, z]: readonly [number, number, number], yaw: number, pitch: number, roll: number) {
  const pivot = -skullTurn.pivot * head.height
  const [cx, cy, cz] = [x * Math.cos(roll) - y * Math.sin(roll), x * Math.sin(roll) + y * Math.cos(roll), z - pivot]
  const [rx, ry, rz] = [cx, cy * Math.cos(pitch) + cz * Math.sin(pitch), cz * Math.cos(pitch) - cy * Math.sin(pitch)]
  return [rx * Math.cos(yaw) + rz * Math.sin(yaw), ry, rz * Math.cos(yaw) - rx * Math.sin(yaw) + pivot] as const
}
/** How far over the moulding’s face a point of the skull on the corner lies, its own coordinates turned already. */
function clearance([sx, sy]: readonly [number, number], [x, y, z]: readonly [number, number, number]) {
  return head.foot + z - profile.heightAt(Math.max(head.reach + sx * x, head.reach + sy * y))
}
describe('Ossuary skull', () => {
  const details = [...new Set(Object.values(graphicsProfiles).map(({frameTriangles}) => frameDetail(frameTriangles)))]
  test('it is cut finer in a graphics mode with more triangles and fits the frame’s own budget with its moulding in every other', () => {
    expect(details).toEqual([1, 4])
    const triangles = details.map(detail => {
      const {cranium, mandible} = skull(head.height, detail)
      return (cranium.getAttribute('position').count + mandible.getAttribute('position').count) / 3
    })
    expect(triangles[0] * 4).toBeLessThan(frameTriangleBudget)
    expect(triangles[1]).toBeGreaterThan(triangles[0] * 12)
  })
  for (const detail of details) {
    test(`however far it turns, the moulding stays out of its sockets and its nasal hole, and unturned, its edge stays buried (detail ${detail})`, () => {
      const {cranium, mandible} = skull(head.height, detail)
      const extremes = [-1, 0, 1].flatMap(yaw => [-1, 0, 1].flatMap(pitch => [-1, 0, 1].map(roll => [yaw * skullTurn.yaw, pitch * skullTurn.pitch, roll * skullTurn.roll[1]] as const)))
      let hollow = Infinity
      let edge = -Infinity
      for (const part of [cranium, mandible]) {
        const position = part.getAttribute('position')
        for (let index = 0; index < position.count; index++) {
          const point = [position.getX(index), position.getY(index), position.getZ(index)] as const
          for (const corner of corners) {
            if (point[2] <= anatomy.rim * head.height + 1e-6) {
              edge = Math.max(edge, clearance(corner, point))
            }
            if (part === cranium && inHollow(point[0], point[1])) {
              for (const [yaw, pitch, roll] of extremes) {
                hollow = Math.min(hollow, clearance(corner, turn(point, yaw, pitch, roll)))
              }
            }
          }
        }
      }
      expect(hollow).toBeGreaterThan(0)
      expect(edge).toBeLessThan(-buried)
    })
  }
})
