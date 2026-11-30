import type {Node} from 'three/webgpu'

import {atan, float, Fn, If, Loop, mx_cell_noise_vec3, vec2, vec3, vec4} from 'three/tsl'

type Vec2 = Node<'vec2'>

/**
 * The seeds stay in the middle 50% of their cells. The seed of the cell containing a point is then at most √2 × 0.75 away, while any seed beyond its 3 × 3 neighborhood is at least 1.25 away. Thus every nearest seed, including both seeds on a pane boundary, is in that neighborhood.
 */
export const paneJitter = 0.5

const neighbor = (index: Node<'int'>) => vec2(float(index.mod(3)), float(index.div(3))).sub(1)
const seed = (cell: Vec2) => cell.add(mx_cell_noise_vec3(vec3(cell, 0)).xy.sub(0.5).mul(paneJitter).add(0.5))
/**
 * The nearest pane’s lattice cell, distance to its nearest edge and direction toward that edge, in lattice units, accurate within the margin below. Both passes search the point’s 3 × 3 neighborhood: the first finds its nearest seed, the second tests the bisectors against every other seed. Testing only the second-closest seed misses portions of short edges near junctions.
 *
 * An outside seed cannot make an edge within (1.25 − √2 × 0.75) / 2 lattice units of the point: its distance exceeds the nearest seed’s by at least that much, and the bisector is at least half the difference away. The lead and its filtering fit within this margin wherever individual panes are resolved.
 */
const paneCell = Fn(([p]: [Vec2]) => {
  const base = p.floor().toVar()
  const cellId = vec2(0).toVar()
  const nearest = float(1e6).toVar()
  const toNearest = vec2(0).toVar()
  Loop(9, ({i}) => {
    const cell = base.add(neighbor(i))
    const toSeed = seed(cell).sub(p)
    const distance = toSeed.dot(toSeed)
    If(distance.lessThan(nearest), () => {
      nearest.assign(distance)
      toNearest.assign(toSeed)
      cellId.assign(cell)
    })
  })
  const inset = float(1e6).toVar()
  const toward = vec2(1, 0).toVar()
  Loop(9, ({i}) => {
    const toSeed = seed(base.add(neighbor(i))).sub(p)
    const across = toSeed.sub(toNearest)
    If(across.dot(across).greaterThan(1e-6), () => {
      const direction = across.normalize()
      const distance = toNearest.add(toSeed).mul(0.5).dot(direction)
      If(distance.lessThan(inset), () => {
        inset.assign(distance)
        toward.assign(direction)
      })
    })
  })
  return vec4(cellId, inset, atan(toward.y, toward.x))
}, {
  p: 'vec2',
  return: 'vec4',
})

export default paneCell
