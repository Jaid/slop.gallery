import type Stencil from '../ornament/Stencil.ts'

/** The damask’s pomegranate in its cartouche, drawn over the old one in hundredths of its motif unit: the same fruit, stems, crown, scrolls, pendant and diagonal leaves in the same places, by a steadier hand. */
export function pomegranate(s: Stencil) {
  s.both(() => {
    // the leaves that sprout from the cartouche along the diagonals of the repeat
    s.place(55, 20, () => acanthus(s), 40, 0.86)
    s.place(57, -2, () => acanthus(s), -34, 0.66, -0.66)
    // one stem of the cartouche, its outer margin lobed like a leaf’s, rolling outward under the crown
    s.over('M0 -86C32 -72 46 -32 45 10C44 46 32 70 5 90L4 96C20 97 32 92 38 84C44 88 52 82 49 75C50 76 47 68 50 66Q56 62 55 53Q61 49 60 40Q65 35 63 26Q68 20 65 11Q68 4 64 -4Q66 -12 61 -19Q61 -27 55 -33Q54 -41 48 -46Q46 -54 40 -58Q37 -65 30 -69C22 -77 10 -85 0 -90Z', 0.7)
    s.cut('M15 -73C43 -50 54 -20 53 10C52 42 42 64 20 88', 1.7)
    // scrolls rolling outward from the foot of the stems, with a leaf turning off each
    s.brush([2, -90, 14, -112, 40, -112, 42, -94], [5, 8, 4.5])
    s.brush([42, -94, 43, -83, 31, -82, 31, -90], [4.5, 3.6, 5])
    s.over('M37 -106C46 -104 54 -108 60 -119C50 -120 40 -116 37 -106Z', 1.2)
    // the crown
    s.over('M8 92C22 88 42 94 49 109Q52 115 50 121C42 110 26 106 9 99Z', 1.3)
    s.over('M5 93C20 97 33 109 33 131C20 124 7 113 3 100Z', 1.3)
    s.cut('M10 101Q23 110 29 123', 1.4)
    s.cut('M15 95Q34 98 45 110', 1.2)
  })
  s.over('M0 88C12 99 13 115 0 135C-13 115 -12 99 0 88Z', 1.4)
  s.cut('M0 97V121', 1.5)
  // the collar that gathers it, and the beads that lead on to the sprigs
  s.over('M-11 92Q0 97 11 92L9 86Q0 90 -9 86Z', 1.2)
  s.dot(0, 140.5, 2.9)
  s.dot(0, -140.5, 2.9)
  // the pendant: three petals hanging from a calyx
  s.both(() => {
    s.over('M2 -98C13 -99 23 -108 24 -124C13 -122 4 -112 1 -102Z', 1.2)
    s.cut('M6 -104Q14 -109 19 -118', 1.1)
  })
  s.over('M0 -97C10 -107 10 -118 0 -135C-10 -118 -10 -107 0 -97Z', 1.3)
  s.cut('M0 -104V-122', 1.4)
  s.over('M-8 -87L8 -87Q10 -96 0 -102Q-10 -96 -8 -87Z', 1.2)
  // the stalk the fruit grows on, with two sepals
  s.both(() => {
    s.over('M2 -68C13 -67 24 -58 27 -44C15 -45 5 -52 2 -68Z', 1.1)
    s.cut('M8 -61Q15 -57 21 -50', 1.1)
  })
  s.brush([0, -90, 0, -74, 0, -58, 0, -34], [6, 4.4, 8])
  // the fruit, split open over its seeds under a flaring calyx
  s.place(0, 0, () => fruit(s), 0, 0.93, 0.97)
}
/** The sprig between two fruits: a rosette of eight petals between two buds. */
export function sprig(s: Stencil) {
  const bud = () => {
    s.both(() => {
      s.over('M5 12C17 14 30 25 32 43C19 40 8 29 5 12Z', 1.2)
      s.cut('M10 19Q20 26 27 36', 1.1)
    })
    s.over('M0 12C9 23 9 37 0 54C-9 37 -9 23 0 12Z', 1.3)
    s.cut('M0 21V42', 1.3)
  }
  bud()
  s.place(0, 0, bud, 180)
  s.both(() => {
    s.over('M10 0C17 7 28 6 37 0C28 -6 17 -7 10 0Z', 1.2)
    s.cut('M18 0H29', 1.1)
  })
  s.cutout('M0 14A14 14 0 1 1 0.01 14Z')
  for (let i = 0; i < 8; i++) {
    s.place(0, 0, () => s.dot(0, 9.2, 3, 4.1), i * 45)
  }
  s.cut('M0 4.6A4.6 4.6 0 1 1 0.01 4.6Z', 1.3)
  s.dot(0, 0, 3.9)
}
/** What the satin shows in its own color: a floret in each opening between the fruits. Mirrored and half a repeat higher they are the same again. */
export function florets(s: Stencil) {
  s.both(() => {
    for (const y of [145, -55]) {
      s.place(69.75, y, () => {
        for (let i = 0; i < 4; i++) {
          s.place(0, 0, () => s.fill('M0 3C6 7 6.5 13 0 20C-6.5 13 -6 7 0 3Z'), i * 90)
          s.place(0, 0, () => s.dot(0, 11, 1.7), i * 90 + 45)
        }
        s.drill(0, 0, 3.4)
        s.dot(0, 0, 2.2)
      })
    }
  })
}
/** An acanthus leaf growing out of a stalk along +x, 62 long and bending upward, with the veins cut into it. */
function acanthus(s: Stencil) {
  s.over('M-4 -1.6Q4 -2 9 -5Q15 -13 24 -12Q22 -8 25 -6Q32 -12 41 -9Q39 -5 42 -2.5Q49 -5 55 -1Q60 3 69 15Q58 11 49 12.5Q49 17 43 20Q37 17 36 13Q34 18 27 19Q20 15 19 10Q14 11 9 6Q4 2.4 -4 1.6Z', 1)
  s.cut('M2 0Q32 -1 56 9', 1.5)
  s.cut('M14 0Q20 3 26 13M15 -0.4Q20 -4 23 -9M30 0.8Q36 5 42 14M31 0.8Q36 -2 40 -6', 1.05)
}
/** The pomegranate itself, its rind split over staggered rows of seeds. */
function fruit(s: Stencil) {
  s.fill('M-9 48C-10 58 -14 66 -21 74C-12 74 -7 70 -4.5 64C-4 70 -2 75 0 80C2 75 4 70 4.5 64C7 70 12 74 21 74C14 66 10 58 9 48Z')
  s.cut('M0 56V68M-5 56Q-7 63 -12 69M5 56Q7 63 12 69', 1)
  s.fill('M0 -37C23 -37 37 -13 36 12C35 35 22 48 9 52Q0 54 -9 52C-22 48 -35 35 -36 12C-37 -13 -23 -37 0 -37Z')
  s.cutout('M0 46C10 36 20 21 18 2C17 -12 8 -24 0 -29C-8 -24 -17 -12 -18 2C-20 21 -10 36 0 46Z')
  for (let row = 0; row < 11; row++) {
    const y = -22.5 + row * 5.9
    const reach = 15.2 * Math.sin(Math.PI * ((y + 31) / 77) ** 0.9)
    for (let x = row % 2 * 3.4; x < reach; x += 6.8) {
      const size = 1 - 0.22 * (x / 16) ** 2
      s.dot(x, y, 2.4 * size, 2.85 * size)
      if (x) {
        s.dot(-x, y, 2.4 * size, 2.85 * size)
      }
    }
  }
  s.both(() => s.cut('M13 -27C27 -17 29 3 27 17C25 30 18 39 10 45', 1.5))
}
