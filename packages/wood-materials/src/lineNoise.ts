import type {Node} from 'three/webgpu'

import {Fn, hash, mix} from 'three/tsl'

type Float = Node<'float'>

/**
 * Smooth noise along a line, from about −1 to 1, a swing per unit of `x`, every `stream` a line of its own. It is as strong and as steep as a straight path through `mx_noise_float`, at a fraction of the cost.
 *
 * Streams a few whole numbers apart are the same line shifted, so take them from {@link lineStream}.
 */
export const lineNoise = Fn(([x, stream]: [Float, Node<'uint'>]) => {
  const cell = x.floor().toVar()
  const t = x.sub(cell).toVar()
  // Every whole number has a height and a slope, both from one hash.
  const from = (corner: Float, distance: Float) => {
    const roll = hash(corner.toInt().toUint().add(stream)).toVar()
    return roll.mul(2).sub(1).mul(0.44).add(roll.mul(1024).fract().mul(2).sub(1).mul(distance).mul(1.6))
  }
  return mix(from(cell, t), from(cell.add(1), t.sub(1)), t.mul(t).mul(t).mul(t.mul(t.mul(6).sub(15)).add(10)))
}).setLayout({
  name: 'woodLineNoise',
  type: 'float',
  inputs: [
    {
      type: 'float',
      name: 'x',
    },
    {
      type: 'uint',
      name: 'stream',
    },
  ],
})

/** The stream of a line, from a value from 0 to 1 of whatever it belongs to. */
export const lineStream = (value: Float) => value.mul(2 ** 24).toUint()
