import type {Point} from './Portrait.ts'

import {smoothstep} from 'math'

import {samples, v} from '../lib/sections.ts'
import {sides} from './Portrait.ts'

type Row = [height: number, places: Array<Point>]

// From below the septum over the nostrils to the tip. Each row of the mesh is told by its height on the bare face, then where its columns are drawn to, from the middle to beside the wing: how far to the side, how high and how far out of the face. The fourth to the sixth go into the nostril, the next three around the wing and the one after them into the crease behind it.
const base: Array<Row> = [
  [-0.531, [[0, -0.535, 0.022], [0.021, -0.535, 0.022], [0.043, -0.533, 0.022], [0.066, -0.531, 0.022], [0.087, -0.529, 0.02], [0.107, -0.528, 0.016], [0.127, -0.527, 0.01], [0.147, -0.526, 0.006], [0.166, -0.525, 0.003], [0.185, -0.525, 0], [0.204, -0.528, 0]]],
  [-0.508, [[0, -0.507, 0.068], [0.025, -0.507, 0.068], [0.048, -0.504, 0.074], [0.071, -0.505, 0.079], [0.092, -0.504, 0.077], [0.112, -0.503, 0.07], [0.131, -0.503, 0.058], [0.15, -0.505, 0.045], [0.167, -0.502, 0.028], [0.18, -0.497, -0.004], [0.2, -0.497, 0]]],
  [-0.486, [[0, -0.497, 0.1], [0.026, -0.496, 0.099], [0.045, -0.488, 0.098], [0.07, -0.415, 0.074], [0.09, -0.415, 0.072], [0.111, -0.476, 0.09], [0.128, -0.493, 0.086], [0.151, -0.491, 0.076], [0.172, -0.481, 0.05], [0.184, -0.471, -0.01], [0.204, -0.47, 0]]],
  [-0.464, [[0, -0.487, 0.131], [0.025, -0.486, 0.13], [0.042, -0.477, 0.128], [0.066, -0.35, 0.088], [0.085, -0.35, 0.085], [0.106, -0.458, 0.118], [0.12, -0.481, 0.116], [0.146, -0.476, 0.104], [0.173, -0.461, 0.07], [0.186, -0.447, -0.012], [0.205, -0.446, 0]]],
  [-0.442, [[0, -0.477, 0.163], [0.025, -0.476, 0.162], [0.042, -0.468, 0.158], [0.062, -0.385, 0.128], [0.08, -0.385, 0.124], [0.099, -0.449, 0.146], [0.112, -0.47, 0.143], [0.138, -0.461, 0.13], [0.169, -0.439, 0.088], [0.187, -0.426, -0.008], [0.206, -0.428, 0]]],
  [-0.42, [[0, -0.463, 0.199], [0.025, -0.463, 0.197], [0.044, -0.46, 0.19], [0.06, -0.459, 0.181], [0.076, -0.457, 0.174], [0.092, -0.453, 0.168], [0.107, -0.447, 0.161], [0.129, -0.434, 0.146], [0.159, -0.415, 0.105], [0.183, -0.402, 0.002], [0.205, -0.407, 0.001]]],
  [-0.398, [[0, -0.446, 0.238], [0.025, -0.447, 0.235], [0.046, -0.446, 0.224], [0.063, -0.442, 0.212], [0.078, -0.437, 0.2], [0.092, -0.431, 0.187], [0.107, -0.423, 0.17], [0.126, -0.409, 0.141], [0.152, -0.394, 0.096], [0.177, -0.382, 0.01], [0.204, -0.383, 0.004]]],
  [-0.371, [[0, -0.418, 0.28], [0.026, -0.42, 0.275], [0.048, -0.418, 0.259], [0.066, -0.413, 0.238], [0.08, -0.406, 0.214], [0.094, -0.398, 0.186], [0.108, -0.389, 0.155], [0.124, -0.382, 0.11], [0.145, -0.375, 0.06], [0.172, -0.367, 0.02], [0.203, -0.359, 0.007]]],
  [-0.342, [[0, -0.375, 0.308], [0.025, -0.375, 0.302], [0.047, -0.374, 0.282], [0.065, -0.371, 0.251], [0.08, -0.365, 0.212], [0.094, -0.358, 0.168], [0.109, -0.354, 0.119], [0.127, -0.35, 0.073], [0.148, -0.341, 0.044], [0.174, -0.337, 0.023], [0.204, -0.335, 0.008]]],
]
// The same for the bridge, by the height its ridge is drawn to, how far it stands out and how broad it is.
const bridge = [
  [-0.315, -0.335, 0.299, 0.123],
  [-0.288, -0.295, 0.275, 0.124],
  [-0.25, -0.25, 0.244, 0.121],
  [-0.2, -0.2, 0.213, 0.116],
  [-0.146, -0.146, 0.184, 0.11],
  [-0.08, -0.08, 0.15, 0.104],
  [0, 0, 0.117, 0.098],
  [0.08, 0.08, 0.09, 0.1],
  [0.16, 0.16, 0.066, 0.11],
  [0.26, 0.26, 0.03, 0.13],
]
const step = 0.0267
/** how many rows of the net above and below it stay where they are, so the nose runs out into the face without a seam */
const margin = 4
/** the heights of all rows of the net on the bare face */
const heights = [-0.7, -0.65, -0.599, -0.55, ...base.map(([height]) => height), ...bridge.map(([height]) => height), 0.36, 0.46, 0.56, 0.66]
/** the turns of the head of all columns of the net, the middle one in front */
const turns = samples(31, i => (i - 15) * step)

/** the turns at which the mesh runs down the nose on either side, closer within the nostrils */
export const columns = [0, 1, 2, 3, 3.5, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(i => i * step)
/** the heights at which it runs across, closer where the nostrils open */
export const rows = [-0.531, -0.508, -0.486, -0.464, -0.442, -0.42, -0.398, -0.371, -0.342, -0.315, -0.288, -0.25, -0.2]

/** The four knots around a place on a line and how much each of them draws it, as in a cubic B-spline. Their spacing may differ. */
const weigh = (knots: ReadonlyArray<number>, at: number) => {
  const i = knots.findLastIndex(knot => knot <= at)
  const weights = [1]
  for (let degree = 1; degree < 4; degree++) {
    let carry = 0
    for (let k = 0; k < degree; k++) {
      const [low, high] = [knots[i + k + 1 - degree], knots[i + k + 1]]
      const part = weights[k] / (high - low)
      weights[k] = carry + (high - at) * part
      carry = (at - low) * part
    }
    weights.push(carry)
  }
  return weights.map((weight, k) => [i - 1 + k, weight])
}

/** A net that draws the skin of a face out into a nose. Its knots move in every direction, so the nostrils are hollow and the wings curl back into the cheeks, while the mesh stays a single grid whose lines follow their rims. */
export default class Nose {
  /** how far each knot moves, by row and column */
  private readonly net

  /** `breadth` tells how far to the side the bare face is at a turn and a height. */
  constructor(breadth: (turn: number, y: number) => number) {
    const ridge = bridge.map(([height, crest, reach, width]): Row => [height, samples(11, (i): Point => {
      const x = i * 0.0207
      // Only the crest sags toward the tip. Beside the wings, the rows are back at their own height.
      return [x, crest + (height - crest) * smoothstep(0, 0.19, x), reach * Math.exp(-((x / width) ** 2.4))]
    })])
    this.net = heights.map(() => turns.map(() => v(0, 0, 0)))
    for (const [i, [height, places]] of [...base, ...ridge].entries()) {
      for (const [column, [x, y, reach]] of places.entries()) {
        for (const side of sides) {
          this.net[margin + i][15 + side * column].set(side * (x - breadth(column * step, height)), y - height, reach)
        }
      }
    }
  }

  /** how far it draws a place on the face to the side, up and out */
  pull(turn: number, y: number) {
    const sum = v(0, 0, 0)
    if (Math.abs(turn) >= columns.at(-1)! || y <= heights[margin - 2] || y >= heights.at(1 - margin)!) {
      return sum
    }
    const across = weigh(turns, turn)
    for (const [i, a] of weigh(heights, y)) {
      for (const [k, b] of across) {
        sum.addScaledVector(this.net[i][k], a * b)
      }
    }
    return sum
  }
}
