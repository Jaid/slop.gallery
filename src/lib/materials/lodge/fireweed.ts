import Cartoon from '../Cartoon.ts'

/** the texels of the drawing, one every 2 mm */
export const [width, height] = [900, 650]
/** half the width and the depth of the rug in millimeters, which the drawing is made in */
const [halfWidth, halfDepth] = [width * 2, height * 2]
const ink = '#161529'
const midnight = '#172d4a'
const lake = '#296278'
const pine = '#24706a'
const sage = '#76a795'
const wine = '#591727'
const red = '#912233'
const poppy = '#c43d2c'
const blush = '#d57763'
const brass = '#ac682f'
const straw = '#e0a955'
const linen = '#eed7a5'
/** The drawing of the Lodge’s rug, as a picture of its lower right quarter, which its material mirrors across both axes: the eight-pointed star of a medallion, sprays of fireweed curling round it on midnight blue, and a border of one continuous flowering vine. */
export default function fireweed() {
  const canvas = new OffscreenCanvas(width, height)
  const ctx = canvas.getContext('2d', {willReadFrequently: true})!
  ctx.scale(0.5, 0.5)
  draw(new Cartoon(ctx))
  const {data} = ctx.getImageData(0, 0, width, height)
  return new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
}
/** A four-lobed wildflower with split petals and long stamens. */
function flower(a: Cartoon, x: number, y: number, size: number, petals: string, throat: string, angle = 0) {
  a.place(x, y, () => {
    a.turn(4, () => {
      a.path('M-28 -27 Q-51 -55 -78 -78 Q-36 -79 -20 -38Z', pine, [ink, 7])
      a.path('M0 -9 C-80 -49 -41 -118 0 -89 C41 -118 80 -49 0 -9Z', petals, [ink, 8])
      a.path('M0 -21 Q-37 -43 -22 -74 Q-9 -71 0 -51 Q9 -71 22 -74 Q37 -43 0 -21Z', throat)
      a.path('M0 -25 V-55', null, [linen, 6])
      a.oval(0, -55, 6, 8, linen)
    })
    a.oval(0, 0, 31, 31, ink, [straw, 7])
    a.oval(0, 0, 16, 16, straw)
  }, angle, size / 100)
}
/** Flame-shaped split leaves double back over the vine. */
function leaf(a: Cartoon, x: number, y: number, angle: number, scale: number, flip = 1, dye = pine) {
  a.place(x, y, () => {
    a.path('M0 0 Q-44 -20 -42 -77 L-29 -68 Q-47 -135 -8 -173 L-6 -151 Q19 -192 78 -193 Q45 -173 44 -122 L34 -130 Q49 -93 20 -62 L16 -80 Q19 -39 0 0Z', dye, [ink, 12], [straw, 4])
    a.path('M0 -18 Q-36 -106 49 -175 Q-18 -106 0 -18Z', sage)
    a.path('M-8 -95 L-26 -115 M-8 -75 L23 -105 M5 -124 L4 -144', null, [straw, 5])
  }, angle, flip * scale, scale)
}
/** One bright tongue, repeated in the starburst and again at the tips of the four branches. */
function flame(a: Cartoon, heart: string, outer: string) {
  a.path('M0 0 C-157 -36 -69 -130 -127 -184 Q-77 -183 -60 -145 C-74 -215 -22 -211 0 -285 C22 -211 74 -215 60 -145 Q77 -183 127 -184 C69 -130 157 -36 0 0Z', outer, [ink, 20], [brass, 10], [linen, 5])
  a.path('M0 -16 C-75 -81 0 -151 0 -235 C0 -151 75 -81 0 -16Z', heart, [ink, 7])
  a.path('M0 -48 Q-22 -80 0 -139 Q22 -80 0 -48Z', straw)
  a.both(() => {
    a.path('M36 -28 Q101 -67 87 -144 Q50 -110 58 -71Z', heart)
    a.oval(70, -93, 7, 12, linen)
  })
}
function starburst(a: Cartoon) {
  // The repeated brass line runs around the whole star, not between its arms.
  const star = new Path2D
  const tip = (i: number, radius: number) => {
    const angle = Math.PI * i / 4
    star.lineTo(radius * Math.cos(angle), radius * Math.sin(angle))
  }
  for (let i = 0; i < 8; i++) {
    tip(i, 635)
    tip(i + 0.21, 513)
    tip(i + 0.35, 484)
    tip(i + 0.5, 492)
    tip(i + 0.65, 484)
    tip(i + 0.79, 513)
  }
  star.closePath()
  a.path(star, wine, [ink, 70], [straw, 49], [wine, 28], [linen, 10])
  a.turn(8, i => {
    a.place(0, -249, () => flame(a, i % 2 ? midnight : red, i % 2 ? poppy : straw), 0, 1.03, 1.11)
    a.place(0, 0, () => {
      a.path('M0 -449 L61 -319 L0 -246 L-61 -319Z', pine, [ink, 12], [linen, 5])
      a.path('M0 -416 L25 -326 L0 -341 L-25 -326Z', sage)
      a.oval(0, -305, 10, 14, linen)
    }, 22.5)
  })
  a.oval(0, 0, 265, 265, midnight, [ink, 38], [brass, 24], [linen, 9])
  a.turn(8, () => {
    a.path('M0 -245 Q109 -174 0 -98 Q-109 -174 0 -245Z', lake, [ink, 8], [sage, 4])
    a.path('M0 -215 Q56 -152 0 -124 Q-56 -152 0 -215Z', linen)
    a.oval(0, -160, 10, 17, red)
    a.place(0, 0, () => a.oval(0, -224, 10, 14, straw), 22.5)
  })
  flower(a, 0, 0, 139, poppy, wine, 45)
}
function field(a: Cartoon) {
  const vine = (path: string) => a.path(path, null, [ink, 35], [brass, 22], [straw, 8])
  // Two interlaced sprays in each spandrel. The large flowers sit clear of the fireguard’s central shadow.
  vine('M431 328 C727 191 683 48 1091 139 C1403 210 1194 607 1009 501 C876 425 995 284 1062 365')
  vine('M636 0 Q923 0 926 269 Q911 391 787 345 Q728 302 785 247')
  leaf(a, 741, 164, 87, 0.84, 1, lake)
  leaf(a, 908, 298, 186, 1.06, 1, sage)
  leaf(a, 1002, 142, 135, 0.83, -1)
  leaf(a, 1227, 256, 63, 1.05, 1, pine)
  flower(a, 788, 262, 91, straw, wine)
  flower(a, 1031, 396, 161, blush, poppy, 22)
  flower(a, 1346, 422, 114, straw, red, 45)
  vine('M70 482 Q53 807 368 910 C639 999 910 542 670 471 Q461 457 603 645')
  vine('M740 0 H1063 C1371 36 1534 742 1020 818 C691 867 781 522 973 644 Q1086 694 998 768')
  leaf(a, 160, 746, 42, 0.96, -1)
  leaf(a, 262, 860, 86, 0.99, -1, lake)
  leaf(a, 704, 764, -50, 0.93, 1, pine)
  leaf(a, 674, 791, 128, 0.9, 1, sage)
  leaf(a, 793, 456, 150, 0.83, 1, lake)
  leaf(a, 1131, 788, -30, 0.86, 1, pine)
  leaf(a, 1319, 534, 101, 0.72, -1, sage)
  flower(a, 383, 613, 144, poppy, wine, 20)
  flower(a, 634, 562, 108, linen, brass, 45)
  flower(a, 938, 718, 96, poppy, wine, 21)
  flower(a, 459, 870, 77, sage, midnight)
  a.place(1182, 677, () => flame(a, wine, poppy), 135, 1.23)
  a.place(1038, 0, () => flame(a, wine, red), 90, 1.35)
  a.place(0, 671, () => flame(a, wine, poppy), 180, 0.97)
  for (const [x, y] of [[266, 771], [1127, 586], [711, 911], [1375, 97], [1154, 909]]) {
    a.place(x, y, () => {
      a.turn(4, () => a.oval(0, -28, 8, 13, straw))
      a.oval(0, 0, 11, 11, blush)
    })
  }
  a.place(0, 0, () => starburst(a), 0, 1.16, 1)
}
function draw(a: Cartoon) {
  for (const [inset, dye] of [[-5, ink], [19, brass], [32, midnight], [47, linen], [58, ink], [72, red], [251, ink], [263, straw], [276, wine], [310, brass], [319, ink], [328, midnight]] as const) {
    a.ctx.fillStyle = dye
    a.ctx.fillRect(0, 0, halfWidth - inset, halfDepth - inset)
  }
  // One continuous vine, terminating in a common flower at each corner.
  const center = 161
  const x = halfWidth - center
  const y = halfDepth - center
  for (const side of [true, false]) {
    const count = side ? 5 : 7
    const pitch = (side ? y : x) / count
    for (let i = 0; i < count; i++) {
      a.place(side ? x : pitch * i, side ? pitch * i : y, () => {
        a.path('M0 0 Q116 -118 232 0', null, [wine, 27], [straw, 11])
        a.path('M96 -53 Q50 21 148 63 Q135 45 150 1 Q123 -2 112 18 Q116 -20 96 -53Z', sage, [ink, 8])
        a.oval(141, -51, 11, 11, linen)
      }, side ? 90 : 0, pitch / 232, i % 2 ? -1 : 1)
    }
    for (let i = 0; i < count; i++) {
      flower(a, side ? x : pitch * i, side ? pitch * i : y, 81, i % 2 ? straw : linen, i % 2 ? midnight : red)
    }
    const beads = side ? 23 : 34
    for (let i = 0; i <= beads; i++) {
      const at = i * ((side ? halfDepth : halfWidth) - 293) / beads
      a.place(side ? halfWidth - 293 : at, side ? at : halfDepth - 293, () => a.path('M-17 0 L0 -10 L17 0 L0 10Z', linen), side ? 90 : 0)
    }
  }
  flower(a, x, y, 83, linen, midnight, 45)
  field(a)
}
