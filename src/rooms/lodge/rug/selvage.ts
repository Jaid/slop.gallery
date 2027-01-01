import type Draft from './Draft.ts'

import {halfDepth, halfWidth, rectangle} from './Cloth.ts'
import woven from './woven.ts'

const coal = '#241c21'
const rust = '#962e1f'
const madder = '#5c1620'
const cream = '#e2c99e'
const ochre = '#c68a3c'
const slate = '#345569'
function diamond(x: number, y = x) {
  return `M0 ${-y}L${x} 0 0 ${y} ${-x} 0Z`
}
/** Keep the kilim’s large areas of clear rust. All the new work belongs to its original diamonds. */
function draw(a: Draft) {
  for (const [inset, dye] of [[-5, '#433032'], [25, ochre], [33, coal], [55, cream], [71, coal], [82, madder], [244, coal], [255, cream], [274, coal], [291, ochre], [300, rust]] as const) {
    a.path(a.outline(rectangle, inset), dye)
  }
  const seal = (field: string) => {
    a.path(diamond(73), ochre, [coal, 8])
    a.path(diamond(50), field)
    a.path(diamond(24), cream)
  }
  const center = 163
  const x = halfWidth - center
  const y = halfDepth - center
  a.place(x, y, () => seal(slate))
  for (const side of [true, false]) {
    const count = side ? 11 : 16
    const pitch = ((side ? y : x) - 73) * 2 / count
    for (let i = 0; i < Math.ceil(count / 2); i++) {
      const at = (i + (count % 2 ? 0 : 0.5)) * pitch
      a.place(side ? x : at, side ? at : y, () => seal(coal), side ? 90 : 0, pitch / 146, 1)
    }
    for (let i = 0; i <= count / 2; i++) {
      const at = (i + (count % 2 ? 0.5 : 0)) * pitch
      a.place(side ? x : at, side ? at : y, () => a.path('M-17 -48 L0 -65 L17 -48 L0 -31Z M-17 48 L0 65 L17 48 L0 31Z', ochre), side ? 90 : 0)
    }
  }
  a.place(1235, 741, () => {
    a.turn(4, () => a.path('M-33 150 L0 204 L33 150', coal))
    a.path(diamond(172), ochre, [coal, 12])
    a.path(diamond(119), coal)
    a.path(diamond(74), slate, [cream, 14])
    a.path(diamond(37), cream)
  })
  const w = 1155
  const h = 663
  const angle = -Math.atan2(h, w) * 180 / Math.PI
  // Turned-back hooks on the outer comb. Inside it, a finer chain in the madder band.
  for (let i = 0; i < 12; i++) {
    const t = (i + 0.5) / 12
    a.place(w * t, h * (1 - t), () => {
      a.path('M-38 -13 V62 H36 V15 H13 V38 H-7 V-13Z', coal)
    }, angle)
  }
  for (const [r, dye] of [[1, coal], [0.943, cream], [0.89, madder], [0.666, coal], [0.645, ochre], [0.579, coal], [0.528, slate], [0.324, coal], [0.294, cream], [0.189, madder]] as const) {
    a.path(diamond(w * r, h * r), dye)
  }
  for (let i = 0; i <= 12; i++) {
    const t = i / 12
    a.place(w * t * 0.777, h * (1 - t) * 0.777, () => {
      a.path(diamond(40, 22), coal, [ochre, 7])
      a.path(diamond(13, 9), cream)
    })
  }
  a.path(diamond(95, 55), ochre)
  a.path(diamond(46, 26), coal)
}

export default woven({
  name: 'Selvage',
  flat: true,
  quarter: true,
  draw,
})
