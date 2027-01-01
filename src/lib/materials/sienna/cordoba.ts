import type Cartoon from '#src/rooms/sienna/carpet/Cartoon.ts'

import packSlopes from '../vesper/packSlopes.ts'
import sheet from './sheet.ts'

export const size = {
  width: 1344,
  height: 1920,
}

// A leatherworker’s die. R is the height the leather swells to, G how bright it is under the varnish and B how much of the metal still shows through the lake.
const field = '#366400'
const blind = '#533400'
const hollow = '#001800'
const bole = '#633617'
const skin = '#938100'
const seed = '#e5d921'
const brass = '#9b7ac4'
const leaf = '#cbafff'
const glint = '#ffdbff'
/** A half-drop repeat. A stroke cut by the edge of the sheet runs back in from the other side. */
export default function cordoba() {
  const pixels = sheet(size, a => {
    a.ctx.fillStyle = field
    a.ctx.fillRect(0, 0, size.width, size.height)
    a.ctx.scale(1.2, 1.2)
    for (const [x, y] of [[560, -400], [0, 400], [1120, 400], [560, 1200], [0, 2000], [1120, 2000]]) {
      a.place(x, y, () => {
        scroll(a)
        a.place(0, 0, () => scroll(a), 0, -1, 1)
        floret(a, 0, 706, 0.56)
        a.place(0, 0, () => fruit(a), 0, 1.1)
      })
    }
  })
  return emboss(pixels)
}
/** Acanthus breaking out of the scroll, cut back into lobes along one side of the spine. */
function plume(a: Cartoon, x: number, y: number, degrees: number, scale: number, flip = 1) {
  a.place(x, y, () => {
    a.path('M0 0C-50 -43 -74 -85 -69 -131Q-47 -96 -33 -103Q-83 -154 -51 -204Q-42 -168 -24 -163Q-53 -218 -1 -245Q-8 -226 4 -207C11 -250 46 -272 101 -253Q48 -245 46 -192L70 -201Q67 -163 27 -142L61 -145Q48 -109 18 -101L51 -106C11 -68 -5 -34 0 0Z', brass, [hollow, 12], [leaf, 5])
    a.path('M0 -10Q-27 -77 -13 -148M-15 -125Q-33 -130 -47 -157M-12 -144Q9 -130 38 -145M-8 -177Q-24 -197 -21 -211M-7 -179Q17 -168 41 -181', null, [bole, 7])
    a.path('M-3 -21C-21 -81 -26 -202 58 -245Q-12 -175 -3 -21', glint)
    a.path('M-7 -58Q-45 -65 -61 -108Q-44 -86 -17 -87M1 -117Q28 -117 52 -138Q32 -100 -4 -100M4 -157Q44 -167 61 -190Q51 -158 4 -151', leaf)
  }, degrees, scale * flip, scale)
}
function floret(a: Cartoon, x: number, y: number, scale: number) {
  a.place(x, y, () => {
    for (let i = 0; i < 8; i++) {
      a.place(0, 0, () => {
        a.path('M0 0Q-43 -52 0 -70Q43 -52 0 0', leaf, [hollow, 6], [brass, 3])
        a.oval(0, -41, 5, 14, bole)
      }, 45 * i)
    }
    a.oval(0, 0, 20, 20, skin, [hollow, 12], [glint, 5])
    a.oval(-4, -5, 6, 6, seed)
  }, 0, scale)
}
/** The right-hand side of the open cartouche, tapering to the base of the next. */
function scroll(a: Cartoon) {
  const curl = (path: string, width: number) => a.path(path, null, [hollow, width + 10], [brass, width], [glint, width / 4])
  // Blind tooling in the red ground and a counter-curve of fine tendrils.
  a.path('M0 542C209 515 374 199 500 218C621 247 531 386 458 326Q419 290 462 270M68 -268C201 -397 264 -182 191 -115C147 -73 160 -18 202 -25Q246 -33 218 -65', null, [blind, 26], [skin, 5])
  curl('M0 187C102 424 396 246 343 25C304 -137 134 -38 200 59Q233 100 257 48', 12)
  curl('M0 -376C154 -581 485 -228 354 -177Q297 -159 299 -222', 11)
  curl('M0 734C0 460 448 403 442 24C438 -245 25 -251 17 -543', 24)
  curl('M0 -586C41 -402 220 -429 205 -307Q199 -259 153 -272', 7)
  // Pearled stems, one pendant at each curled end.
  for (const [x, y] of [[255, 48], [299, -220], [153, -272]]) {
    a.oval(x, y, 14, 14, leaf, [hollow, 5])
    a.oval(x - 3, y - 3, 5, 5, glint)
  }
  plume(a, 17, 666, 30, 0.65, -1)
  plume(a, 70, 546, 34, 0.86)
  plume(a, 211, 440, 35, 0.86, -1)
  plume(a, 343, 302, 26, 1.09)
  plume(a, 427, 156, -1, 0.81, -1)
  plume(a, 426, 4, -16, 0.78)
  plume(a, 400, -110, -49, 0.6)
  plume(a, 86, -385, -31, 0.68)
  plume(a, 153, 275, 73, 0.63, -1)
  // The split calyx beneath the fruit.
  a.path('M0 227C164 157 39 110 190 96Q222 79 218 51C286 92 218 137 185 128Q196 149 225 145C180 215 147 181 126 186Q142 205 167 197Q136 246 74 226L0 297Z', brass, [hollow, 13], [leaf, 5])
  a.path('M0 254Q67 225 126 168Q153 142 184 142Q143 164 129 186Q74 241 0 254', glint)
  floret(a, 211, -157, 0.83)
  floret(a, 273, 377, 0.55)
}
function fruit(a: Cartoon) {
  // A scalloped crown and an open pomegranate. The pairs of arils lean away from a central rib.
  a.path('M-41 -103Q-39 -173 -103 -195Q-63 -209 -36 -185L-43 -228L-18 -209L0 -257L18 -209L43 -228L36 -185Q63 -209 103 -195Q39 -173 41 -103Z', leaf, [hollow, 14], [brass, 7])
  a.path('M0 -145Q-25 -174 0 -215Q25 -174 0 -145', skin, [bole, 5])
  const hull = 'M0 153C-162 153 -209 -45 -76 -121Q-67 -147 0 -133Q67 -147 76 -121C209 -45 162 153 0 153Z'
  a.path(hull, skin, [hollow, 29], [brass, 19], [glint, 6])
  a.place(0, 0, () => a.path(hull, bole, [hollow, 14], [leaf, 9]), 0, 0.78)
  a.path('M0 -108V120', null, [brass, 6])
  for (const sign of [-1, 1]) {
    a.place(0, 0, () => {
      a.path('M69 -102Q166 -4 83 92Q151 0 69 -102', seed)
      for (const [x, y] of [[24, -77], [61, -58], [25, -31], [66, -13], [94, 10], [25, 16], [62, 33], [27, 67], [59, 77]]) {
        a.place(x, y, () => {
          a.path('M0 -23C-53 20 47 40 0 -23', seed, [hollow, 9], [leaf, 5])
          a.oval(-4, 3, 3, 6, glint)
        }, 19)
      }
    }, 0, sign, 1)
  }
  floret(a, 0, 196, 0.8)
  floret(a, 0, -362, 0.94)
}
/** Round off the shoulders of the punch. Both the softening and the slope measurement wrap at the repeat. Pack the two slopes, tone and gilding for a single filtered read. */
function emboss(pixels: Uint8Array<ArrayBuffer>) {
  const {width, height} = size
  const n = width * height
  const rows = new Float32Array(n)
  const heights = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    heights[i] = pixels[i * 4] * (0.004 / 255)
    pixels[i * 4 + 3] = pixels[i * 4 + 2]
    pixels[i * 4 + 2] = pixels[i * 4 + 1]
  }
  // Small cuts have sharp shoulders, the broad leaves round over much further.
  for (const radius of [2, 11]) {
    soften(heights, rows, width, radius)
    soften(rows, heights, height, radius, radius === 2 ? 1 : 0.46)
  }
  packSlopes(heights, pixels, width, 1.18 / width, 1.68 / height)
  return pixels
}
/** A moving average across each row. Write the transpose so the next pass runs down the columns. */
function soften(source: Float32Array, target: Float32Array, width: number, radius: number, mix = 1) {
  const height = source.length / width
  const gain = mix / (2 * radius + 1)
  for (let y = 0; y < height; y++) {
    const offset = y * width
    let sum = 0
    for (let x = -radius; x < radius; x++) {
      sum += source[offset + (x + width) % width]
    }
    for (let x = 0; x < width; x++) {
      sum += source[offset + (x + radius) % width]
      const i = x * height + y
      target[i] = sum * gain + target[i] * (1 - mix)
      sum -= source[offset + (x - radius + width) % width]
    }
  }
}
