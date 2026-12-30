import type Cartoon from './Cartoon.ts'
import type {RugPattern} from './Cartoon.ts'

const indigo = '#233657'
const charcoal = '#27212d'
const wine = '#762c3b'
const madder = '#b53a32'
const brick = '#ca5738'
const lake = '#347479'
const ocher = '#e5a545'
const celadon = '#91b5a3'
const bone = '#f9dfae'
const wool = '#ffefce'
function star(p: Cartoon, light: string, dark: string) {
  p.path('M-3 -7 L0 -10 L3 -7 H7 V-3 L10 0 L7 3 V7 H3 L0 10 L-3 7 H-7 V3 L-10 0 L-7 -3 V-7Z', light, charcoal, 1.2)
  p.path('M-2 -2 V-5 H2 V-2 H5 V2 H2 V5 H-2 V2 H-5 V-2Z', dark)
  p.path('M0 -2 L2 0 L0 2 L-2 0Z', wool)
}
/** A pair of opposed ram’s horns. */
function horns(p: Cartoon, dye: string, eye: string) {
  p.mirror(() => {
    p.path('M0 11 V3 L9 -6 V-9 H6 V-6 H2 V-10 L5 -13 H11 L14 -10 V-3 L7 4 H12 V1 H16 V5 L12 9 H8 V6 L3 11Z', dye)
    p.path('M0 0 L3 -3 L0 -6Z', eye)
  })
}
function seal(p: Cartoon, background: string, accent: string, kind: number) {
  if (kind === 0) {
    p.rotate(4, () => {
      p.path('M-4 -5 L-11 -12 L-5 -18 L0 -13 L5 -18 L11 -12 L4 -5Z', accent, charcoal, 1.3)
      p.path('M0 -9 L3 -12 L0 -15 L-3 -12Z', background)
    })
    p.path('M-3 -3 H3 V3 H-3Z', ocher)
  } else if (kind === 1) {
    p.rotate(4, () => p.path('M-4 -9 V-14 H-8 V-17 H-3 V-14 H3 V-17 H8 V-14 H4 V-9Z', accent))
    star(p, ocher, background)
  } else {
    p.rotate(2, () => p.put(0, -8, () => horns(p, accent, ocher), 0, 0.79))
  }
}
/** Everything in the göl turns on the warp or the weft, even the little hooked teeth climbing its steps. */
function medallion(p: Cartoon, ground: string, heart: string, light: string, accent: string, kind: number) {
  const step = new Path2D
  const turn = new DOMMatrix
  for (let quarter = 0; quarter < 4; quarter++) {
    const side = new Path2D('M0 -45 H9 V-36 H18 V-27 H27 V-18 H36 V-9 H45 V0 L0 0Z')
    step.addPath(side, turn.rotate(quarter * 90))
  }
  p.mirror(() => {
    for (let i = 0; i < 4; i++) {
      p.put(9 + i * 9, -36 + i * 9, () => {
        p.path('M-2 0 V-13 H4 V-8 H1 V-5 H7 V-15 H-5 V0Z', light, charcoal, 1)
      })
    }
    p.path('M-3 -44 V-53 H4 V-57 H9 V-52 H5 V-49 H1 V-44Z', accent, charcoal, 0.8)
  }, true)
  for (const [size, dye] of [[1.06, charcoal], [1.01, light], [0.94, charcoal], [0.89, ground]] as const) {
    p.put(0, 0, () => p.path(step, dye), 0, size)
  }
  p.rotate(4, () => {
    p.put(0, -34, () => star(p, accent, ground), 0, 0.55)
    for (const side of [-1, 1]) {
      p.put(0, 0, () => {
        p.path('M7 -25 V-29 H11 V-25 H14 V-22 H10 V-25Z M18 -21 H22 V-17 H18Z', light)
        p.path('M8 -19 H18 V-10 H14 V-15 H8Z', accent)
      }, 0, side, 1)
    }
  })
  p.path('M-11 -21 H11 L21 -11 V11 L11 21 H-11 L-21 11 V-11Z', heart, light, 2.4)
  seal(p, heart, light, kind)
}
/** A border with stars at the four turns, reciprocal hooks in the main band and a narrow running-water guard. */
function border(p: Cartoon, field: string, band: string, thread: string, turn: number) {
  p.ground(-8, charcoal)
  for (const [inset, dye] of [[1.6, brick], [3, wine], [4, thread], [5, charcoal], [6, band], [21, charcoal], [22.5, thread], [23.8, wine], [28.8, charcoal], [30, field]] as const) {
    p.ground(inset, dye, inset + 6)
  }
  const colors = [ocher, brick, bone, lake, madder, celadon]
  p.rotate(2, () => {
    for (let i = -16; i <= 16; i++) {
      p.put(i * 5.8, -165, () => p.path('M-2 1 L0 -2 L2 1 L0 3Z', colors[(i + 18 + turn) % 6]))
    }
    p.mirror(() => p.put(86.5, -150.5, () => star(p, thread, wine), 0, 0.76))
    for (const side of [false, true]) {
      p.put(side ? 86.5 : 0, side ? 0 : -150.5, () => {
        const count = side ? 16 : 9
        const pitch = (side ? 286 : 158) / count
        for (let i = 0; i < count; i++) {
          const dye = colors[(turn + i) % 6]
          p.put((i - (count - 1) / 2) * pitch, 0, () => {
            if (turn % 2) {
              star(p, dye, band)
              return
            }
            p.path('M-9 0 L-2 -7 H3 L9 0 L2 7 H-3Z', dye, charcoal, 1.2)
            p.path('M-6 0 L-2 -4 H2 V-2 H-1 L-3 0Z M6 0 L2 4 H-2 V2 H1 L3 0Z', band)
            p.path('M-2 0 L0 -2 L2 0 L0 2Z', wool)
            p.path('M-9 -6 H-4 L-9 -1Z M9 6 H4 L9 1Z', thread)
          }, 0, pitch / (turn % 2 ? 24 : 18), (i % 2 ? 1 : -1) * (turn % 2 ? 0.71 : 1))
        }
        const run = side ? 136 : 72
        for (let x = -run; x < run; x += 8) {
          p.path(`M${x} 14 l4 -4 l4 4`, null, thread, 1.7)
        }
      }, side ? Math.PI / 2 : 0)
    }
  })
}
/** The two designs, which take turns down the hall: three medallions on blue, then two on red. `turn` shifts the colors and seals along their row. */
const designs = [
  {
    field: indigo,
    band: wine,
    heart: madder,
    medallions: 3,
    turn: 7,
  },
  {
    field: madder,
    band: indigo,
    heart: wine,
    medallions: 2,
    turn: 6,
  },
] as const
const kilim: RugPattern = {
  name: 'Ram’s horn',
  thickness: 0.009,
  fringe: 0.091,
  designs: designs.length,
  draw(p, design) {
    const {band, field, heart, medallions, turn} = designs[design]
    const triple = medallions === 3
    border(p, field, band, bone, turn)
    for (let i = 0; i < medallions; i++) {
      const middle = triple && i === 1
      p.put(0, triple ? (i - 1) * 86 : (i - 0.5) * 126, () => {
        medallion(p, middle ? heart : band, middle ? band : heart, bone, i % 2 ? celadon : ocher, (turn + i) % 3)
        p.mirror(() => p.put(59, 0, () => star(p, ocher, wine), 0, 0.6))
      }, 0, 0.95, triple ? 0.73 : 1.06)
    }
    if (!triple) {
      p.mirror(() => {
        p.put(47, 0, () => star(p, ocher, indigo), 0, 1.36)
        p.put(23, 0, () => star(p, celadon, wine), 0, 0.6)
      })
    }
    p.mirror(() => {
      for (const y of triple ? [43, 119] : [111]) {
        p.put(48, y, () => horns(p, bone, ocher), Math.PI, 0.84)
      }
      for (const y of triple ? [20, 66, 104] : [25, 92]) {
        p.put(61, y, () => star(p, celadon, band), 0, 0.55)
      }
    }, true)
  },
}
export default kilim
