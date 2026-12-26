import type {PlanePoint} from '../ornaments.ts'
import type {Cutter, Outline} from './cutters.ts'
import type IcedCookie from './IcedCookie.ts'

import {degreesToRadians, lerp} from 'math'
import hsl from 'okhsl'

import {arc, canePath, cutters} from './cutters.ts'

/** a cookie: what it is cut with and what goes on it, step by step */
export type CookieDesign = {
  cutter: Cutter
  /** how glossy its icing dries, 0 to 1 */
  gloss: number
  ice: (cookie: IcedCookie) => void
  /** what its icing came out like, the same on any sheet */
  seed: number
}

/** the food colors in the drawer, straight out of the bottle */
export const icings = {
  blue: hsl.integer(226, 78, 67),
  brown: hsl.integer(44, 64, 38),
  green: hsl.integer(152, 96, 52),
  ink: hsl.integer(262, 32, 18),
  navy: hsl.integer(259, 80, 38),
  orange: hsl.integer(55, 98, 66),
  red: hsl.integer(23, 97, 43),
  white: hsl.integer(90, 40, 96),
  yellow: hsl.integer(93, 98, 85),
}
const {blue, brown, green, ink, navy, orange, red, white, yellow} = icings
/** how glossy icing dries: butter icing spread with a knife, thin icing poured, and thin icing poured evenly */
const [buttery, poured, flooded] = [0.2, 0.34, 0.4]
/** points on a sagging line from one side to the other */
const swag = (x0: number, y0: number, x1: number, y1: number, sag = 0.03): Outline => Array.from({length: 9}, (_, i): PlanePoint => {
  const t = i / 8
  return [lerp(x0, x1, t), lerp(y0, y1, t) - 4 * sag * t * (1 - t)]
})
/** a line that swings from side to side as it goes, `waves` times */
const wavy = (x0: number, y0: number, x1: number, y1: number, waves: number, swing = 0.014): Outline => Array.from({length: waves * 6 + 1}, (_, i): PlanePoint => {
  const t = i / (waves * 6)
  const length = Math.hypot(x1 - x0, y1 - y0)
  const aside = Math.sin(t * waves * Math.PI * 2) * swing
  return [lerp(x0, x1, t) - (y1 - y0) / length * aside, lerp(y0, y1, t) + (x1 - x0) / length * aside]
})
/** `count` points on a line, its ends among them */
const row = (x0: number, y0: number, x1: number, y1: number, count: number): Outline => Array.from({length: count}, (_, i): PlanePoint => {
  const t = i / (count - 1)
  return [lerp(x0, x1, t), lerp(y0, y1, t)]
})
/** an outline, smaller, as a closed line */
const within = (outline: Outline, scale: number, up: number): Outline => [...outline, outline[0]].map(([x, y]) => [x * scale, y * scale + up] as const)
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
/** how icing runs and lines are drawn under a steady hand */
const even = {
  margin: 0.055,
  ragged: 0.007,
}
const calm = {
  blobs: 0.25,
  shaky: 0.25,
}
/** Every cookie there is, the alike ones side by side. Some are iced by children, with butter icing out of three bowls spread by whoever could reach the table, some by somebody with a lot of patience, icing thin enough to run, colored sugar and every jar of sprinkles in the house, and a few by a steady hand. */
export const designs = {
  redGarlandTree: {
    cutter: 'tree',
    gloss: buttery,
    ice: cookie => {
      cookie.spread(green, {heading: 2})
        .pipe(red, lights.map(([x, y]) => [-x, y] as const), 0.0135, {blobs: 0.7})
        .dots(white, lights.map(([x, y]) => [-x, y] as const), 0.03)
        .dots(yellow, [[0, 0.46]], 0.05)
    },
    seed: 5,
  },
  yellowGarlandTree: {
    cutter: 'tree',
    gloss: buttery,
    ice: cookie => {
      cookie.spread(green, {heading: 0.2})
        .pipe(yellow, lights, 0.0115, {blobs: 0.6})
        .dots(red, lights, 0.029)
        .dots(white, [[0.01, 0.46], [-0.04, 0.05], [0.08, -0.12], [-0.1, -0.25]], 0.03)
    },
    seed: 6,
  },
  sugaredTree: {
    cutter: 'tree',
    gloss: poured,
    ice: cookie => {
      cookie.pour(green).sugar(0.85)
    },
    seed: 1,
  },
  stringedTree: {
    cutter: 'tree',
    gloss: poured,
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
    seed: 2,
  },
  baubleTree: {
    cutter: 'tree',
    gloss: flooded,
    ice: cookie => {
      cookie.pour(green, even)
      const garlands = [[0.265, 0.085], [0.09, 0.14], [-0.07, 0.19], [-0.24, 0.27]] as const
      for (const [y, half] of garlands) {
        cookie.pipe(white, swag(-half, y, half, y, 0.035), 0.0125, calm)
      }
      for (const [i, [y, half]] of garlands.entries()) {
        const count = i + 2
        for (const [k, spot] of row(-half * 0.78, y - 0.065, half * 0.78, y - 0.065, count).entries()) {
          cookie.dots((i + k) % 2 ? yellow : red, [spot], 0.0225)
        }
      }
      cookie.dots(yellow, [[0, 0.42]], 0.036)
    },
    seed: 2,
  },
  redBauble: {
    cutter: 'bauble',
    gloss: buttery,
    ice: cookie => {
      cookie.spread(red, {heading: 0.4})
        .dots(white, [[0.01, 0.425]], 0.062)
      for (const [y, half] of [[0.17, 0.27], [-0.03, 0.35], [-0.25, 0.3]]) {
        cookie.pipe(green, swag(-half, y + 0.07, half, y - 0.07, 0.01), 0.0125)
      }
      cookie.dots(yellow, [...row(-0.24, 0.12, 0.24, 0, 5), ...row(-0.27, -0.09, 0.22, -0.2, 5)], 0.024)
        .dots(white, [[-0.09, 0.265], [0.08, 0.235], [-0.08, -0.37], [0.09, -0.385]], 0.025)
    },
    seed: 0,
  },
  yellowBauble: {
    cutter: 'bauble',
    gloss: buttery,
    ice: cookie => {
      cookie.spread(yellow, {heading: 2.1})
        .dots(white, [[0, 0.43]], 0.058)
        .pipe(white, wavy(-0.33, 0.13, 0.33, 0.11, 5), 0.015)
        .pipe(white, wavy(-0.34, -0.2, 0.32, -0.23, 5), 0.015)
        .dots(green, row(-0.26, -0.04, 0.27, -0.07, 5), 0.03)
        .dots(red, [[-0.14, 0.24], [0.13, 0.25], [-0.13, -0.34], [0.14, -0.35]], 0.032)
    },
    seed: 1,
  },
  greenBauble: {
    cutter: 'bauble',
    gloss: buttery,
    ice: cookie => {
      cookie.spread(green, {heading: 1.2})
        .dots(white, [[-0.01, 0.425]], 0.056)
        .pipe(white, wavy(-0.2, 0.25, -0.13, -0.42, 6, 0.018), 0.017)
        .pipe(white, wavy(0.16, 0.27, 0.2, -0.38, 6, 0.018), 0.017)
        .dots(red, row(0, 0.23, 0.03, -0.38, 6), 0.031)
        .pipe(yellow, swag(-0.33, 0.1, -0.3, -0.27, 0), 0.011)
        .pipe(yellow, swag(0.33, 0.08, 0.32, -0.21, 0), 0.011)
    },
    seed: 2,
  },
  yellowBell: {
    cutter: 'bell',
    gloss: buttery,
    ice: cookie => {
      cookie.spread(yellow, {heading: 0.3})
      for (const [y, half] of [[0.33, 0.15], [0.13, 0.21], [-0.07, 0.25], [-0.27, 0.35]]) {
        cookie.pipe(red, swag(-half, y + 0.03, half, y - 0.01, 0.025), 0.013)
      }
      cookie.dots(green, [...row(-0.12, 0.23, 0.12, 0.2, 3), ...row(-0.18, 0.03, 0.17, 0, 4), ...row(-0.22, -0.18, 0.22, -0.2, 5)], 0.021)
        .dots(red, [[0, -0.43]], 0.045)
    },
    seed: 7,
  },
  greenBell: {
    cutter: 'bell',
    gloss: buttery,
    ice: cookie => {
      cookie.spread(green, {heading: 1.7})
        .pipe(white, [[-0.38, -0.335], [-0.29, -0.2], [-0.23, 0.04], [-0.2, 0.28], [-0.11, 0.41], [0.02, 0.43], [0.12, 0.4], [0.2, 0.27], [0.23, 0.03], [0.29, -0.2], [0.39, -0.33], [0.2, -0.35], [0, -0.34], [-0.2, -0.355], [-0.37, -0.34]], 0.0165, {shaky: 1.5})
        .dots(red, [...row(-0.09, 0.3, 0.09, 0.3, 2), ...row(-0.12, 0.16, 0.13, 0.15, 3), ...row(-0.14, 0.02, 0.15, 0.01, 3), ...row(-0.18, -0.12, 0.19, -0.12, 4), ...row(-0.24, -0.25, 0.25, -0.24, 5)], 0.025)
        .dots(white, [[0, -0.435]], 0.05)
    },
    seed: 8,
  },
  stripedBell: {
    cutter: 'bell',
    gloss: buttery,
    ice: cookie => {
      cookie.spread(yellow, {heading: 2.4})
        .pipe(red, [[-0.37, -0.34], [-0.28, -0.18], [-0.215, 0.06], [-0.185, 0.28], [-0.1, 0.41], [0.02, 0.43], [0.12, 0.39], [0.19, 0.26], [0.22, 0.02], [0.28, -0.19], [0.38, -0.34], [0, -0.35], [-0.36, -0.35]], 0.0165, {shaky: 1.3})
      for (const [y, half] of [[0.24, 0.15], [0.07, 0.17], [-0.1, 0.21]]) {
        cookie.pipe(green, swag(-half, y, half, y + 0.015, 0.02), 0.012)
      }
      cookie.dots(white, [...row(-0.08, 0.32, 0.08, 0.32, 2), ...row(-0.12, 0.15, 0.12, 0.14, 3), ...row(-0.15, -0.03, 0.15, -0.03, 3), ...row(-0.2, -0.23, 0.2, -0.22, 4)], 0.026)
        .dots(white, [[0, -0.44]], 0.048)
    },
    seed: 9,
  },
  redBell: {
    cutter: 'bell',
    gloss: flooded,
    ice: cookie => {
      cookie.pour(red, even)
        .pipe(white, swag(-0.195, 0.16, 0.195, 0.16, 0.012), 0.0135, calm)
        .pipe(white, swag(-0.31, -0.255, 0.31, -0.255, 0.012), 0.0145, calm)
        .dots(white, row(-0.19, -0.05, 0.19, -0.05, 5), 0.026)
        .dots(white, [[0, -0.43]], 0.046)
    },
    seed: 3,
  },
  sprinkledBulb: {
    cutter: 'bulb',
    gloss: poured,
    ice: cookie => {
      cookie.pour(white).sprinkle([red, green, red, green, white], 74)
    },
    seed: 3,
  },
  redBulb: {
    cutter: 'bulb',
    gloss: poured,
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
    seed: 4,
  },
  yellowStar: {
    cutter: 'star',
    gloss: buttery,
    ice: cookie => {
      const outline = Array.from({length: 11}, (_, i): PlanePoint => {
        const angle = degreesToRadians(90 + i * 36)
        const radius = i % 2 ? 0.215 : 0.41
        return [Math.cos(angle) * radius, Math.sin(angle) * radius]
      })
      cookie.spread(yellow)
        .pipe(white, outline, 0.0145, {shaky: 1.6})
        .dots(green, outline.filter((_, i) => i % 2 === 0 && i < 10), 0.044)
        .dots(red, [[0.005, 0]], 0.075)
    },
    seed: 12,
  },
  redStar: {
    cutter: 'star',
    gloss: buttery,
    ice: cookie => {
      const inner = Array.from({length: 11}, (_, i): PlanePoint => {
        const angle = degreesToRadians(90 + i * 36)
        const radius = i % 2 ? 0.17 : 0.29
        return [Math.cos(angle) * radius, Math.sin(angle) * radius]
      })
      cookie.spread(red)
        .pipe(white, inner, 0.0175, {shaky: 1.7})
        .pipe(green, [[-0.05, 0.05], [0.055, 0.045], [0.05, -0.055], [-0.055, -0.05], [-0.05, 0.05]], 0.016)
    },
    seed: 13,
  },
  whiteStar: {
    cutter: 'star',
    gloss: poured,
    ice: cookie => {
      cookie.pour(white).sugar()
    },
    seed: 7,
  },
  blueStar: {
    cutter: 'star',
    gloss: poured,
    ice: cookie => {
      cookie.pour(blue).sugar(0.8)
    },
    seed: 8,
  },
  partyStar: {
    cutter: 'star',
    gloss: poured,
    ice: cookie => {
      cookie.pour(red)
        .sprinkle([green, green, red, white], 40)
        .pearls([white], 46)
    },
    seed: 9,
  },
  goldenStar: {
    cutter: 'star',
    gloss: flooded,
    ice: cookie => {
      cookie.pour(yellow, even)
      for (let i = 0; i < 5; i++) {
        cookie.pipe(white, spoke(i, 0.04, 0.3, 5, 90), 0.0135, calm)
      }
      cookie.dots(white, Array.from({length: 5}, (_, i) => spoke(i, 0.385, 1, 5, 90)[0]), 0.027).dots(white, [[0, 0]], 0.052)
    },
    seed: 0,
  },
  blueFlake: {
    cutter: 'snowflake',
    gloss: poured,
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
    seed: 11,
  },
  whiteFlake: {
    cutter: 'snowflake',
    gloss: flooded,
    ice: cookie => {
      cookie.pour(white, {
        margin: 0.04,
        ragged: 0.007,
      })
      for (let i = 0; i < 6; i++) {
        const angle = degreesToRadians(30 + i * 60)
        const at = (along: number, across: number): PlanePoint => [Math.cos(angle) * along - Math.sin(angle) * across, Math.sin(angle) * along + Math.cos(angle) * across]
        cookie.pipe(navy, [at(0, 0), at(0.43, 0)], 0.0125, calm)
        for (const [out, side] of [[0.13, 0.04], [0.25, 0.052], [0.35, 0.04]]) {
          cookie.pipe(navy, [at(out + side, side), at(out, 0), at(out + side, -side)], 0.0105, calm)
        }
      }
    },
    seed: 5,
  },
  whiteCane: {
    cutter: 'cane',
    gloss: buttery,
    ice: cookie => {
      cookie.spread(white, {
        margin: 0.03,
        swipes: 16,
      })
      for (const stripe of stripes(12, 0.07)) {
        cookie.pipe(red, stripe, 0.0165, {
          blobs: 0.7,
          shaky: 1.6,
        })
      }
    },
    seed: 10,
  },
  redCane: {
    cutter: 'cane',
    gloss: buttery,
    ice: cookie => {
      cookie.spread(red, {
        margin: 0.03,
        swipes: 16,
      })
      for (const stripe of stripes(7, 0.062)) {
        cookie.pipe(white, stripe, 0.031, {
          blobs: 0.5,
          shaky: 0.8,
        })
      }
    },
    seed: 11,
  },
  stripedCane: {
    cutter: 'cane',
    gloss: poured,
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
    seed: 13,
  },
  redHatSnowman: {
    cutter: 'snowman',
    gloss: buttery,
    ice: cookie => {
      cookie.spread(white, {margin: 0.03})
        .spread(red, {
          area: box(-0.3, 0.335, 0.3, 0.6),
          margin: 0.025,
          ragged: 0.012,
          swipes: 5,
        })
        .pipe(red, swag(-0.15, 0.055, 0.15, 0.05, 0.02), 0.024)
        .dots(ink, [[-0.06, 0.24], [0.06, 0.245]], 0.024)
        .dots(red, [[0, 0.195]], 0.021)
        .pipe(red, arc(0, 0.225, 0.095, 218, 322, 7), 0.0115)
        .dots(green, [[0.005, -0.06], [-0.01, -0.19], [0.01, -0.32]], 0.03)
    },
    seed: 16,
  },
  greenScarfSnowman: {
    cutter: 'snowman',
    gloss: poured,
    ice: cookie => {
      cookie.pour(white, {margin: 0.045}).pour(brown, {
        area: hat,
        margin: 0.03,
        ragged: 0.008,
      })
      face(scarf(green)(cookie))
    },
    seed: 5,
  },
  redScarfSnowman: {
    cutter: 'snowman',
    gloss: poured,
    ice: cookie => {
      cookie.pour(white, {margin: 0.045}).pour(ink, {
        area: hat,
        margin: 0.03,
        ragged: 0.008,
      })
        .pipe(red, [[-0.13, 0.36], [0, 0.35], [0.13, 0.36]], 0.017, {blobs: 0})
      face(scarf(red)(cookie))
    },
    seed: 6,
  },
  redScarfGoose: {
    cutter: 'goose',
    gloss: buttery,
    ice: cookie => {
      cookie.spread(white, {
        margin: 0.03,
        heading: 0.3,
      })
        .spread(orange, {
          area: [[0.3, 0.2], [0.55, 0.2], [0.55, 0.42], [0.31, 0.4]],
          margin: 0.02,
          ragged: 0.01,
          swipes: 3,
        })
        .spread(orange, {
          area: box(-0.2, -0.52, 0.2, -0.37),
          margin: 0.025,
          ragged: 0.012,
          swipes: 3,
        })
        .dots(ink, [[0.2, 0.37]], 0.024)
        .pipe(red, swag(0.035, 0.16, 0.27, 0.15, 0.02), 0.029)
        .pipe(red, [[0.08, 0.13], [0.05, 0.05], [0.07, -0.03]], 0.021)
        .pipe(white, [[-0.32, 0.03], [-0.2, -0.09], [-0.05, -0.11], [0.09, -0.04]], 0.0155)
    },
    seed: 17,
  },
  greenScarfGoose: {
    cutter: 'goose',
    gloss: poured,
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
    seed: 15,
  },
  dottedHeart: {
    cutter: 'heart',
    gloss: poured,
    ice: cookie => {
      cookie.pour(red).dots(white, [[0, 0.17], ...[[-0.09, 0.26], [-0.2, 0.3], [-0.31, 0.24], [-0.345, 0.12], [-0.28, -0.03], [-0.19, -0.15], [-0.095, -0.265]].flatMap(([x, y]) => [[x, y], [-x, y]] as const), [0, -0.36]], 0.021)
    },
    seed: 14,
  },
  nestedHeart: {
    cutter: 'heart',
    gloss: flooded,
    ice: cookie => {
      cookie.pour(red, even)
        .pipe(white, within(cutters.heart, 0.68, 0.01), 0.011, calm)
        .pipe(white, within(cutters.heart, 0.4, 0.02), 0.0155, calm)
    },
    seed: 1,
  },
  stocking: {
    cutter: 'stocking',
    gloss: poured,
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
    seed: 0,
  },
  mitten: {
    cutter: 'mitten',
    gloss: poured,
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
    seed: 12,
  },
  wreath: {
    cutter: 'round',
    gloss: poured,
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
    seed: 10,
  },
} satisfies Record<string, CookieDesign>
export type CookieId = keyof typeof designs
