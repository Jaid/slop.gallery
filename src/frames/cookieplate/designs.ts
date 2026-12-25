import type {PlanePoint} from '../lib/ornaments.ts'
import type {Cutter, Outline} from './cutters.ts'
import type IcedCookie from './IcedCookie.ts'

import {degreesToRadians, lerp} from 'math'
import hsl from 'okhsl'

import {arc, canePath} from './cutters.ts'

/** a cookie: what it is cut with and what goes on it, step by step */
export type CookieDesign = {
  cutter: Cutter
  ice: (cookie: IcedCookie) => void
}

/** the food colors in the drawer, straight out of the bottle */
export const icings = {
  blue: hsl.integer(226, 78, 67),
  brown: hsl.integer(44, 64, 38),
  green: hsl.integer(152, 96, 52),
  ink: hsl.integer(262, 32, 18),
  orange: hsl.integer(55, 98, 66),
  red: hsl.integer(23, 97, 43),
  white: hsl.integer(90, 40, 96),
}
const {blue, brown, green, ink, orange, red, white} = icings
/** points on a sagging line from one side to the other */
const swag = (x0: number, y0: number, x1: number, y1: number, sag = 0.03): Outline => Array.from({length: 9}, (_, i): PlanePoint => {
  const t = i / 8
  return [lerp(x0, x1, t), lerp(y0, y1, t) - 4 * sag * t * (1 - t)]
})
const spoke = (i: number, from: number, to: number, count = 6, turn = 30): Outline => {
  const angle = degreesToRadians(turn + i * 360 / count)
  return [[Math.cos(angle) * from, Math.sin(angle) * from], [Math.cos(angle) * to, Math.sin(angle) * to]]
}
const box = (left: number, low: number, right: number, high: number): Outline => [[left, low], [right, low], [right, high], [left, high]]
/** the bends of a fir tree’s lights, from the top down */
const lights: Outline = [[-0.07, 0.33], [0.13, 0.27], [-0.17, 0.16], [0.21, 0.03], [-0.25, -0.1], [0.27, -0.21], [-0.3, -0.31]]
/** stripes across a candy cane, square to the way it runs there and slanted a little */
const stripes = (count: number, half: number): Array<Outline> => {
  const lengths = canePath.slice(1).map(([x, y], i) => Math.hypot(x - canePath[i][0], y - canePath[i][1]))
  const total = lengths.reduce((sum, length) => sum + length, 0)
  return Array.from({length: count}, (_, k) => {
    let left = (k + 0.5) / count * total
    let i = 0
    while (left > lengths[i]) {
      left -= lengths[i++]
    }
    const [[ax, ay], [bx, by]] = [canePath[i], canePath[i + 1]]
    const [dx, dy] = [(bx - ax) / lengths[i], (by - ay) / lengths[i]]
    const [x, y] = [ax + dx * left, ay + dy * left]
    return [[x - dy * half + dx * 0.035, y + dx * half + dy * 0.035], [x + dy * half - dx * 0.035, y - dx * half - dy * 0.035]] as const
  })
}
const scarf = (tone: number) => (cookie: IcedCookie) => cookie.pipe(tone, swag(-0.155, 0.06, 0.155, 0.055, 0.025), 0.022, {blobs: 0.3})
  .pipe(tone, [[0.1, 0.045], [0.125, -0.02], [0.115, -0.085]], 0.02, {blobs: 0.4})
  .pipe(tone, [[0.1, 0.045], [0.165, -0.005], [0.185, -0.055]], 0.019, {blobs: 0.4})
/** a snowman’s face and buttons, drawn with the finest tip there was */
const face = (cookie: IcedCookie) => cookie.dots(ink, [[-0.055, 0.255], [0.06, 0.26]], 0.017)
  .pipe(orange, [[-0.01, 0.21], [0.045, 0.2], [0.1, 0.205]], 0.0135, {blobs: 0.7})
  .dots(ink, arc(0.01, 0.23, 0.1, 205, 335, 6), 0.0095)
  .dots(brown, [[0, -0.09], [0.012, -0.19], [-0.004, -0.29]], 0.025)
const hat = box(-0.3, 0.335, 0.3, 0.6)
/** Icing thin enough to run, colored sugar and every jar of sprinkles in the house, by somebody with a lot of patience. */
export const designs = {
  stocking: {
    cutter: 'stocking',
    ice: cookie => {
      cookie.pour(red)
        .pour(white, {
          area: box(-0.4, 0.245, 0.4, 0.6),
          margin: 0.05,
          ragged: 0.012,
          thick: 0.026,
        })
        .sugar(1, box(-0.4, 0.25, 0.4, 0.6))
    },
  },
  sugaredTree: {
    cutter: 'tree',
    ice: cookie => {
      cookie.pour(green).sugar(0.85)
    },
  },
  stringedTree: {
    cutter: 'tree',
    ice: cookie => {
      cookie.pour(green)
        .pour(brown, {
          area: box(-0.2, -0.6, 0.2, -0.405),
          margin: 0.04,
          ragged: 0.006,
        })
        .pipe(white, lights.flatMap(([x, y], i) => (i ? swag(...lights[i - 1], x, y, 0.025).slice(1) : [[x, y]])), 0.0145, {
          blobs: 0.5,
          shaky: 0.7,
        })
        .dots(red, [[0.03, 0.31], [-0.02, 0.2], [0.02, 0.085], [0.12, 0.05], [-0.12, -0.055], [0, -0.04], [0.14, -0.17], [-0.08, -0.27], [0.03, -0.245]], 0.022)
    },
  },
  sprinkledBulb: {
    cutter: 'bulb',
    ice: cookie => {
      cookie.pour(white).sprinkle([red, green, red, green, white], 74)
    },
  },
  redBulb: {
    cutter: 'bulb',
    ice: cookie => {
      cookie.pour(red)
        .pour(white, {
          area: box(-0.3, 0.3, 0.3, 0.6),
          margin: 0.045,
          ragged: 0.014,
          thick: 0.024,
        })
        .pipe(red, swag(-0.06, 0.4, 0.07, 0.42, -0.01), 0.008, {
          blobs: 0.2,
          proud: 0.2,
        })
    },
  },
  greenScarf: {
    cutter: 'snowman',
    ice: cookie => {
      cookie.pour(white, {margin: 0.045}).pour(brown, {
        area: hat,
        margin: 0.03,
        ragged: 0.008,
      })
      face(scarf(green)(cookie))
    },
  },
  redScarf: {
    cutter: 'snowman',
    ice: cookie => {
      cookie.pour(white, {margin: 0.045}).pour(ink, {
        area: hat,
        margin: 0.03,
        ragged: 0.008,
      })
        .pipe(red, [[-0.13, 0.36], [0, 0.35], [0.13, 0.36]], 0.017, {blobs: 0})
      face(scarf(red)(cookie))
    },
  },
  whiteStar: {
    cutter: 'star',
    ice: cookie => {
      cookie.pour(white).sugar()
    },
  },
  blueStar: {
    cutter: 'star',
    ice: cookie => {
      cookie.pour(blue).sugar(0.8)
    },
  },
  partyStar: {
    cutter: 'star',
    ice: cookie => {
      cookie.pour(red)
        .sprinkle([green, green, red, white], 40)
        .pearls([white], 46)
    },
  },
  wreath: {
    cutter: 'round',
    ice: cookie => {
      cookie.pour(white, {margin: 0.09})
      // Leaves drawn into the wet icing with a toothpick.
      for (let i = 0; i < 18; i++) {
        const angle = i / 18 * Math.PI * 2
        const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
        for (const [out, on] of [[0.305, 0.12], [0.195, 0.1]]) {
          const [tx, ty] = [Math.cos(angle + on) * out, Math.sin(angle + on) * out]
          cookie.pipe(green, [[cos * 0.25, sin * 0.25], [(cos * 0.25 + tx) / 2 + cos * 0.004, (sin * 0.25 + ty) / 2 + sin * 0.004], [tx, ty]], 0.0165, {
            blobs: 0.5,
            proud: 0.1,
            shaky: 0.5,
          })
        }
      }
      cookie.dots(red, Array.from({length: 9}, (_, i) => [Math.cos(i * 0.698 + 0.2) * 0.25, Math.sin(i * 0.698 + 0.2) * 0.25] as const), 0.021)
    },
  },
  blueFlake: {
    cutter: 'snowflake',
    ice: cookie => {
      cookie.pour(blue, {margin: 0.035})
      for (let i = 0; i < 6; i++) {
        const angle = degreesToRadians(30 + i * 60)
        const at = (along: number, across: number): PlanePoint => [Math.cos(angle) * along - Math.sin(angle) * across, Math.sin(angle) * along + Math.cos(angle) * across]
        cookie.pipe(white, [at(0, 0), at(0.42, 0)], 0.0125, {
          blobs: 0.4,
          proud: 0.7,
          shaky: 0.7,
        })
        for (const out of [0.29, 0.36]) {
          cookie.pipe(white, [at(out + 0.045, 0.045), at(out, 0)], 0.0115, {
            blobs: 0.7,
            proud: 0.7,
            shaky: 0.5,
          })
            .pipe(white, [at(out + 0.045, -0.045), at(out, 0)], 0.0115, {
              blobs: 0.7,
              proud: 0.7,
              shaky: 0.5,
            })
        }
      }
      cookie.dots(white, arc(0, 0, 0.165, 0, 300, 5), 0.02, {proud: 0.8})
    },
  },
  mitten: {
    cutter: 'mitten',
    ice: cookie => {
      cookie.pour(green)
        .pour(white, {
          area: box(-0.4, -0.6, 0.4, -0.29),
          margin: 0.045,
          ragged: 0.012,
          thick: 0.026,
        })
        .sugar(1, box(-0.4, -0.6, 0.4, -0.29))
      for (let i = 0; i < 3; i++) {
        cookie.pipe(white, [spoke(i, 0.1, 0, 3, 90)[0], spoke(i, 0.1, 0, 3, 270)[0]].map(([x, y]) => [x + 0.02, y + 0.08] as const), 0.0125, {
          blobs: 0.5,
          shaky: 0.6,
        })
      }
    },
  },
  cane: {
    cutter: 'cane',
    ice: cookie => {
      cookie.pour(white, {margin: 0.03})
      for (const stripe of stripes(9, 0.072)) {
        cookie.pipe(red, stripe, 0.024, {
          blobs: 0.1,
          proud: 0.25,
          shaky: 0.8,
        })
      }
    },
  },
  heart: {
    cutter: 'heart',
    ice: cookie => {
      cookie.pour(red).dots(white, [[0, 0.17], ...[[-0.09, 0.26], [-0.2, 0.3], [-0.31, 0.24], [-0.345, 0.12], [-0.28, -0.03], [-0.19, -0.15], [-0.095, -0.265]].flatMap(([x, y]) => [[x, y], [-x, y]] as const), [0, -0.36]], 0.021)
    },
  },
  goose: {
    cutter: 'goose',
    ice: cookie => {
      cookie.pour(white, {margin: 0.035})
        .pour(orange, {
          area: [[0.3, 0.2], [0.55, 0.2], [0.55, 0.42], [0.31, 0.4]],
          margin: 0.03,
          ragged: 0.005,
        })
        .pour(orange, {
          area: box(-0.2, -0.52, 0.2, -0.37),
          margin: 0.03,
          ragged: 0.005,
        })
        .dots(ink, [[0.2, 0.375]], 0.018)
        .pipe(green, swag(0.035, 0.16, 0.265, 0.15, 0.025), 0.024, {blobs: 0.3})
        .pipe(green, [[0.08, 0.13], [0.06, 0.06], [0.08, -0.02]], 0.019, {blobs: 0.4})
        .pipe(white, [[-0.36, 0.06], [-0.24, -0.07], [-0.08, -0.11], [0.08, -0.05]], 0.0125, {shaky: 0.7})
    },
  },
} satisfies Record<string, CookieDesign>
