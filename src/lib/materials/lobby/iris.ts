/** One light of the glass wall. The cartoon is drawn at 1000 × 2000, from the cornice down, with the origin on the stem. */
export const [width, height] = [1024, 2048]

/** Bake the glass in color and the raised copper leading in alpha. Both passes use the same paths, so crossing a stem over a leaf covers the leaf’s lines too. */
export default function iris() {
  const ctx = new OffscreenCanvas(width, height).getContext('2d', {willReadFrequently: true})!
  ctx.translate(width / 2, 0)
  ctx.scale(width / 1000, height / 2000)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  const draw = (metal: boolean) => {
    ctx.fillStyle = metal ? 'black' : '#164662'
    ctx.fillRect(-500, 0, 1000, 2000)
    const piece = (shape: Path2D | string, glass?: string, weight = 4.3) => {
      const path = typeof shape === 'string' ? new Path2D(shape) : shape
      if (glass) {
        ctx.fillStyle = metal ? 'black' : glass
        ctx.fill(path)
      }
      ctx.lineWidth = weight * 2.28
      ctx.strokeStyle = metal ? 'black' : '#081a30'
      ctx.stroke(path)
      ctx.lineWidth = weight
      ctx.strokeStyle = metal ? 'white' : '#e8b75f'
      ctx.stroke(path)
    }
    const jewel = (x: number, y: number, r: number, tint: string) => {
      const path = new Path2D
      path.arc(x, y, r, 0, Math.PI * 2)
      piece(path, tint)
    }
    const mirror = (half: () => void) => {
      half()
      ctx.save()
      ctx.scale(-1, 1)
      half()
      ctx.restore()
    }
    // Scalloped transom with a sunrise fan above each hanging teardrop.
    mirror(() => {
      piece('M-8 -10 H520 V505 C423 159 213 447 0 310 Z', '#173349')
      piece('M500 580 C436 178 234 519 0 326', undefined, 6)
      piece('M500 388 C437 225 305 260 219 265 Q353 221 500 49 Z', '#23716f')
      piece('M500 296 Q456 190 342 213 Q437 145 500 76 Z', '#5aaf91')
      piece('M500 30 C350 217 287 296 0 292 L0 30 Z', '#116179')
      for (let i = 0; i < 6; i++) {
        const x = 56 + 62 * i
        piece(`M${x} 30 Q${x * 0.94} ${159 - 14 * i} 0 259`, undefined, 3)
      }
      piece('M0 245 Q254 295 370 61 Q250 252 0 215 Z', '#58b6ac')
      jewel(419, 292, 22, '#e9864d')
      for (let i = 1; i < 4; i++) {
        jewel(419 - i * 41, 301 - i * 3, 10 - i, '#ffe494')
      }
    })
    piece('M-510 32 H510 M-510 55 H510', undefined, 6)
    jewel(0, 246, 93, '#164865')
    jewel(0, 246, 74, '#b86b36')
    jewel(0, 246, 57, '#ffd786')
    piece('M0 286 C-43 377 -101 414 0 504 C101 414 43 377 0 286 Z', '#48aca6', 5)
    piece('M0 342 Q-51 423 0 468 Q51 423 0 342 Z', '#ecae4a')
    jewel(0, 544, 16, '#eb8d45')
    // Two pools of light behind the iris, with a string of bubbles following the inner arc.
    jewel(0, 1560, 329, '#145873')
    jewel(0, 1560, 305, '#176782')
    for (let i = -10; i <= 10; i++) {
      const angle = i * 0.128
      jewel(317 * Math.sin(angle), 1560 - 317 * Math.cos(angle), i % 3 ? 5 : 8, i % 3 ? '#65baba' : '#ffd581')
    }
    piece('M-28 2010 Q4 1623 -40 1457 H40 Q-4 1623 28 2010Z', '#8eaf58')
    mirror(() => {
      // Tall sword leaves, a bent stem carrying a bud, then the short shoots in front of it.
      piece('M107 2020 C465 1800 246 1412 500 1150 C353 1424 628 1765 207 2020Z', '#238585', 5)
      piece('M174 2010 C507 1760 310 1402 500 1150', undefined, 3)
      piece('M500 1392 C430 1485 468 1668 500 1782 C532 1668 570 1485 500 1392 Z', '#5bb797')
      piece('M84 2010 C122 1759 389 1452 305 1224 Q307 1367 248 1455 C146 1624 139 1714 84 2010Z', '#2f7254')
      piece('M301 1327 C226 1295 246 1209 329 1136 C353 1231 380 1288 301 1327Z', '#ba7065')
      piece('M301 1327 Q374 1274 329 1136 Q353 1200 301 1327Z', '#ffcf88', 2.6)
      piece('M301 1335 Q302 1260 383 1216 Q358 1310 301 1335Z', '#8ebc74')
      piece('M316 2010 C230 1867 114 1853 68 1562 C59 1885 158 1886 204 2010Z', '#86be81', 5)
      piece('M262 2010 C196 1872 117 1874 68 1562', undefined, 2.5)
      piece('M0 1989 C231 1723 126 1652 363 1513 C220 1735 293 1889 0 1989Z', '#167768', 5)
      piece('M0 1989 C224 1794 168 1662 363 1513 C141 1684 171 1732 0 1898Z', '#48a787')
      piece('M-8 2010 C99 1937 358 2011 500 1665 Q432 1897 284 2010Z', '#57a381')
      piece('M121 2010 Q379 1930 500 1665 Q424 1942 375 2010Z', '#14586a')
      // Standards and the swept-back falls of the flower.
      piece('M0 1510 C-15 1414 126 1323 177 1364 Q93 1416 123 1460 Q87 1488 0 1510Z', '#ef9961')
      piece('M0 1501 C30 1417 269 1360 265 1509 C204 1464 192 1559 55 1513Z', '#ffe4a6', 5)
      piece('M6 1510 C92 1502 198 1396 265 1509', undefined, 2.5)
      piece('M0 1518 C122 1416 145 1533 155 1601 C60 1560 62 1653 0 1518Z', '#d46954')
      piece('M0 1518 Q101 1489 155 1601 Q42 1524 0 1518Z', '#ffc665', 2.5)
    })
    piece('M0 1515 Q-155 1341 0 1278 Q155 1341 0 1515Z', '#ffeab8', 5)
    piece('M0 1515 Q-74 1382 0 1315 Q74 1382 0 1515Z', '#e9903d')
    piece('M0 1495 C-55 1535 -76 1594 0 1650 C76 1594 55 1535 0 1495Z', '#ffe2a0')
    jewel(0, 1508, 24, '#f4ad30')
    piece('M-510 1960 H510 M-510 1986 H510', undefined, 7)
    return ctx.getImageData(0, 0, width, height).data
  }
  const glass = draw(false)
  const leading = draw(true)
  for (let i = 0; i < glass.length; i += 4) {
    glass[i + 3] = leading[i]
  }
  return new Uint8Array(glass.buffer, glass.byteOffset, glass.byteLength)
}
