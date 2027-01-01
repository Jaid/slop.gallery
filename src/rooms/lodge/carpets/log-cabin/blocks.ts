import hsl from 'okhsl'
import StableRandom from 'stable-random'

/** the wools, as what shows in them besides their own color */
export const weaves = ['tweed', 'herringbone', 'check', 'stripe', 'plain'] as const
export type Weave = typeof weaves[number]

/** a strip of blanket wool, sewn in between its neighbors */
export type Strip = {
  accent: number
  dye: number
  /** whether it runs along x rather than along z */
  lengthwise: boolean
  /** middle of the strip, from the middle of the carpet in meters */
  position: readonly [x: number, z: number]
  /** along x and z */
  size: readonly [number, number]
  weave: Weave
}
type Wool = Pick<Strip, 'accent' | 'dye' | 'weave'>

/** blocks along x and z */
export const blockCount = [8, 6] as const
/** how wide a strip is, like a log of the walls seen from across the room */
export const logWidth = 0.06
/** how wide the square in the middle of a block is */
const hearthSize = 0.09
/** rounds of strips about every hearth */
const rounds = 3
export const blockSize = hearthSize + rounds * 2 * logWidth
/** how wide the binding round all of them is */
export const bindingWidth = 0.04
export const carpetSize = [blockCount[0] * blockSize + bindingWidth * 2, blockCount[1] * blockSize + bindingWidth * 2] as const

const wool = (weave: Weave, dye: readonly [number, number, number], accent: readonly [number, number, number]): Wool => ({
  dye: hsl.integer(...dye),
  accent: hsl.integer(...accent),
  weave,
})
/** All of them keep to one end of the scale, as the figure of the quilt is drawn by nothing but light against dark. */
const pale: ReadonlyArray<Wool> = [
  wool('tweed', [84, 34, 78], [66, 40, 58]),
  wool('herringbone', [76, 52, 69], [86, 36, 80]),
  wool('stripe', [88, 34, 76], [33, 70, 42]),
  wool('tweed', [72, 62, 67], [84, 40, 78]),
  wool('check', [82, 38, 76], [68, 40, 59]),
]
const dark: ReadonlyArray<Wool> = [
  wool('herringbone', [46, 28, 12], [54, 28, 22]),
  wool('tweed', [152, 46, 14], [136, 32, 26]),
  wool('check', [30, 82, 19], [34, 40, 9]),
  wool('herringbone', [240, 44, 15], [234, 30, 27]),
  wool('stripe', [48, 50, 15], [62, 56, 36]),
]
/** the hearths, from the sofa to the fire */
const hearths = [hsl.integer(26, 90, 22), hsl.integer(28, 92, 26), hsl.integer(30, 94, 30), hsl.integer(33, 96, 35), hsl.integer(36, 97, 40), hsl.integer(40, 98, 46)]
const binding = wool('plain', [28, 78, 15], [28, 78, 15])

/**
 * The strips of a quilt in the log cabin pattern: in every block, strips of wool are laid round a hearth one after another like the logs of a cabin, pale ones on the two sides in the light and dark ones on the two in the shade.
 *
 * The blocks are turned so that their light halves form a lozenge round the middle of the carpet, in a setting quilters call Barn Raising. The hearths glow brighter the nearer they lie to the fire.
 */
export default function layLogs(): Array<Strip> {
  const random = new StableRandom({seed: 'log cabin'})
  const strips: Array<Strip> = []
  const used = new Map<string, number>
  const [columns, rows] = blockCount
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const x = (column + 0.5 - columns / 2) * blockSize
      const z = (row + 0.5 - rows / 2) * blockSize
      /** toward the middle of the carpet along x and z */
      const inX = x < 0 ? 1 : -1
      const inZ = z < 0 ? 1 : -1
      // Rings of light and shade take turns outward from the middle.
      const ring = Math.floor(Math.abs(x) / blockSize) + Math.floor(Math.abs(z) / blockSize)
      const isLightInside = ring % 2 === 0
      strips.push({
        dye: hearths[row],
        accent: hsl.integer(50, 92, 52),
        lengthwise: true,
        position: [x, z],
        size: [hearthSize, hearthSize],
        weave: 'tweed',
      })
      // The same wool never lies on both sides of a seam between two blocks, where it would pass for one broad strip.
      const beside = new Set([used.get(`${column - 1}:${row}`), used.get(`${column}:${row - 1}`)])
      const first = random.next().rollItem(pale.keys().toArray())
      const choice = pale.keys().map(index => (first + index) % pale.length).find(index => !beside.has(index))!
      used.set(`${column}:${row}`, choice)
      // Every strip covers the end of the one laid before it, so the four sides of a round interlock.
      let [from, to, near, far] = [-hearthSize / 2, hearthSize / 2, -hearthSize / 2, hearthSize / 2]
      /** Lays a strip from its near corner to its far one in the block’s own frame, whose axes point to the middle of the carpet. */
      const put = (cloth: Wool, lengthwise: boolean, [left, top]: readonly [number, number], [right, bottom]: readonly [number, number]) => {
        strips.push({
          ...cloth,
          lengthwise,
          position: [x + inX * (left + right) / 2, z + inZ * (top + bottom) / 2],
          size: [right - left, bottom - top],
        })
      }
      for (let round = 0; round < rounds; round++) {
        const light = (side: number) => pale[(choice + round * 2 + side) % pale.length]
        const shaded = (side: number) => dark[(choice * 2 + round * 2 + side) % dark.length]
        const [inner, outer] = isLightInside ? [light, shaded] : [shaded, light]
        put(inner(0), false, [to, near], [to + logWidth, far])
        to += logWidth
        put(inner(1), true, [from, far], [to, far + logWidth])
        far += logWidth
        put(outer(0), false, [from - logWidth, near], [from, far])
        from -= logWidth
        put(outer(1), true, [from, near - logWidth], [to, near])
        near -= logWidth
      }
    }
  }
  // The binding overlaps at the corners like the logs of a wall.
  const [width, depth] = carpetSize
  for (const side of [-1, 1]) {
    strips.push({
      ...binding,
      lengthwise: true,
      position: [side * bindingWidth / 2, side * (depth - bindingWidth) / 2],
      size: [width - bindingWidth, bindingWidth],
    }, {
      ...binding,
      lengthwise: false,
      position: [side * (width - bindingWidth) / 2, -side * bindingWidth / 2],
      size: [bindingWidth, depth - bindingWidth],
    })
  }
  return strips
}
