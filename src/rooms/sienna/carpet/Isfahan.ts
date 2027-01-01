import type Cartoon from '#src/lib/materials/Cartoon.ts'
import type {Design} from './Design.ts'

import {siennaRugThickness} from '#src/lib/gallery/sienna.ts'

const ink = '#090e20'
const blue = '#0a1a42'
const lapis = '#24385d'
const sky = '#466696'
const jade = '#255151'
const sage = '#54766c'
const plum = '#280e23'
const red = '#401025'
const coral = '#652638'
const pink = '#844758'
const straw = '#755436'
const honey = '#875f47'
const flax = '#857b71'
const pearl = '#ab9885'
/** A lobed toranj and two hanging lamps, with split-leaf arabesques and sprays of peonies in madder. */
function draw(a: Cartoon) {
  const {ctx} = a
  const pair = (drawHalf: () => void) => {
    drawHalf()
    a.place(0, 0, drawHalf, 0, -1, 1)
  }
  const vine = (path: string, dye = honey, size = 8) => a.path(path, null, [plum, size + 8], [dye, size])
  const leaves = new Path2D('M0 0Q-25 -65 -12 -80Q-7 -50 0 -41Q5 -90 36 -101Q17 -74 22 -41Q13 -12 0 0Z')
  function leaf(x: number, y: number, angle: number, scale = 1, dye = sage) {
    a.place(x, y, () => a.path(leaves, dye, [ink, 5]), angle, scale)
  }
  const lance = new Path2D('M0 0Q-20 -21 -13 -50L-26 -45Q-28 -78 -10 -99L-25 -92Q-16 -143 13 -152L1 -152Q30 -187 89 -183Q46 -164 51 -125L41 -139Q53 -90 34 -76L34 -92Q32 -53 8 -35Q7 -14 0 0')
  function saz(x: number, y: number, angle: number, scale = 1, flip = 1, dye = jade) {
    a.place(x, y, () => {
      a.path(lance, dye, [ink, 13], [honey, 5])
      a.path('M-3 -16Q12 -43 6 -78Q2 -145 68 -177Q13 -145 19 -89Q26 -43 -3 -16', flax)
      a.path('M9 -108L-5 -131M10 -83L31 -110M6 -66L-7 -84', null, [honey, 6])
    }, angle, scale * flip, scale)
  }
  // The secondary sprigs turn aside from the scrolling stem, each ending in a little three-lipped bud.
  function sprig(x: number, y: number, angle: number, scale = 1, flip = 1) {
    a.place(x, y, () => {
      vine('M0 0 Q85 -76 28 -156', straw, 6)
      leaf(22, -24, -23, 0.81)
      leaf(43, -66, 58, 0.7, sky)
      a.path('M31 -143Q-23 -149 -22 -196Q-3 -192 9 -180Q-8 -201 8 -220Q29 -212 28 -185Q34 -201 48 -202Q57 -164 31 -143', pink, [ink, 6])
      a.oval(20, -179, 9, 15, plum)
      a.oval(31, -150, 12, 9, flax, [ink, 4])
    }, angle, scale * flip, scale)
  }
  // Smaller curling florets, in the gaps left by the main stems.
  const curl = new Path2D('M0 0C141 -3 77 -242 214 -211C289 -194 256 -90 177 -119Q138 -146 181 -169')
  function tendril(x: number, y: number, angle: number, scale: number, flip: number) {
    a.place(x, y, () => {
      a.path(curl, null, [plum, 12], [honey, 6])
      leaf(63, -32, -31, 0.63, jade)
      leaf(98, -110, -18, 0.62, sage)
      leaf(237, -119, 90, 0.53, jade)
      rose(183, -163, 40, sky, plum, 6)
      rose(113, -146, 34, pink, plum, 6)
      a.path('M36 -10Q142 -12 183 -73', null, [honey, 6])
      leaf(134, -31, 116, 0.58, lapis)
      for (const [cx, cy] of [[169, -73], [199, -74], [188, -47]]) {
        a.oval(cx, cy, 13, 14, flax, [ink, 6])
      }
    }, angle, scale * flip, scale)
  }
  const petal = new Path2D('M0 -21 Q-50 -54 -29 -81Q-14 -96 0 -110Q14 -96 29 -81Q50 -54 0 -21')
  function rose(x: number, y: number, size: number, outer: string, inner: string, petals = 8) {
    a.place(x, y, () => {
      a.oval(0, 0, 72, 72, ink, [ink, 15], [honey, 6])
      for (let i = 0; i < petals; i++) {
        a.place(0, 0, () => {
          a.path(petal, outer, [ink, 6])
          a.path('M0 -34Q-26 -56 0 -85Q26 -56 0 -34', inner)
          a.oval(0, -55, 5, 9, honey)
        }, i * 360 / petals, 8 / petals, 1)
      }
      a.oval(0, 0, 36, 36, inner, [ink, 12], [flax, 5])
      a.oval(0, 0, 16, 16, honey, [ink, 6])
    }, 0, size / 100)
  }
  // A palmette seen in profile, with a pair of opposed curling calyxes enclosing a pomegranate.
  function lotus(x: number, y: number, angle: number, scale: number, petals = pink, center = blue) {
    a.place(x, y, () => {
      a.path('M0 123C-153 118 -172 -35 -108 -43Q-112 -97 -54 -102Q-29 -128 0 -174Q29 -128 54 -102Q112 -97 108 -43C172 -35 153 118 0 123Z', center, [ink, 26], [honey, 15], [plum, 6])
      pair(() => {
        a.path('M0 99Q142 97 117 -26Q104 -6 92 -10Q99 -79 46 -92Q77 -37 54 4Q29 37 0 34Z', petals, [ink, 8], [flax, 4])
        a.path('M26 70Q93 61 108 8Q79 39 61 28Q76 -1 73 -33Q56 24 26 70', coral)
        a.place(88, 52, () => a.path(petal, sky, [ink, 10]), 53, 0.6)
        a.oval(68, 61, 8, 8, pearl)
      })
      a.path('M0 44C-103 6 -21 -55 0 -126C21 -55 103 6 0 44Z', petals, [ink, 12], [flax, 6])
      a.path('M0 30Q-45 0 0 -79Q45 0 0 30', plum)
      a.oval(0, -11, 12, 20, honey)
      rose(0, 81, 43, flax, coral, 6)
    }, angle, scale)
  }
  // Main and minor scrolls are drawn separately, so the flowers grow out of the vines rather than a repeating lattice.
  ctx.fillStyle = red
  ctx.fillRect(0, 0, 2400, 3600)
  vine('M0 2716 C448 2716 522 2113 232 2058 C-6 2022 24 2358 212 2278 Q291 2243 233 2189 M0 2445 C360 2445 646 2999 1213 2842 C1635 2726 1266 2036 942 2294 C742 2454 947 2672 1072 2519 C1124 2457 1099 2386 1020 2393', sky)
  vine('M1620 0 C1577 370 1142 526 1088 233 C1046 -18 1382 -64 1344 162 Q1330 243 1254 207 M1731 0 C1731 485 1010 732 1108 1203 C1173 1511 1640 1454 1581 1129 Q1555 978 1383 1047 C1268 1093 1355 1259 1433 1196')
  vine('M0 1541 C492 1541 660 962 1225 743 C1678 567 1903 1376 1543 1748 C1140 2164 580 1785 741 1456 C846 1241 1052 1440 967 1558 Q925 1613 866 1556', sky, 9)
  vine('M1489 1778 C1329 2226 685 2088 546 2395 C387 2747 938 2821 791 2519 M956 1976 C524 1739 810 1237 502 1237', sage, 11)
  vine('M1277 389 C1006 454 841 718 844 966 C847 1205 1120 1298 1178 1080 Q1209 950 1099 933 M0 2867 C445 2867 629 2613 620 2272 C609 1828 284 1750 259 1551', straw, 7)
  vine('M1776 472 Q1626 667 1434 622 C1224 570 1192 821 1397 819 M0 1897 C286 1897 543 1665 599 1502 C724 1148 373 1080 423 1334 M1413 1820 Q1217 1631 1137 1847', straw, 6)
  for (const [x, y, angle, scale, flip] of [
    [1671, 200, -29, 0.98, 1],
    [1472, 297, -102, 1.26, 1],
    [1636, 534, 77, 0.87, 1],
    [1363, 622, -17, 1, -1],
    [1087, 676, 130, 0.94, 1],
    [1579, 1066, 88, 0.84, 1],
    [1066, 1273, 118, 0.96, -1],
    [766, 1376, 86, 0.87, -1],
    [428, 1447, -61, 0.72, 1],
    [1494, 1374, 171, 0.9, 1],
    [311, 1783, 13, 0.84, 1],
    [741, 1488, 151, 0.82, -1],
    [1171, 1790, 7, 1, 1],
    [1062, 1904, 14, 0.74, -1],
    [933, 2029, 180, 0.86, 1],
    [658, 2161, -28, 1.03, -1],
    [117, 2074, 15, 0.84, 1],
    [215, 2276, 18, 0.87, -1],
    [442, 2374, 158, 0.77, -1],
    [767, 2660, -42, 0.92, 1],
    [1335, 2456, -132, 0.88, 1],
    [1357, 2158, -20, 1.02, -1],
    [1160, 2630, 121, 0.91, -1],
    [451, 2697, 175, 0.91, 1],
    [714, 2721, 105, 0.92, 1],
  ]) {
    tendril(x, y, angle, scale, flip)
  }
  for (const [x, y, angle, scale, flip] of [
    [1450, 293, 51, 1.16, -1],
    [1169, 351, -104, 0.75, 1],
    [1503, 532, -142, 0.8, 1],
    [913, 671, 4, 0.78, -1],
    [1580, 863, 79, 0.87, -1],
    [1357, 759, -58, 0.7, -1],
    [844, 944, 106, 0.77, -1],
    [1139, 1289, -18, 1, 1],
    [1686, 1253, 163, 0.95, 1],
    [1078, 1180, 149, 0.66, 1],
    [783, 1400, -66, 0.81, -1],
    [641, 1467, 149, 0.75, -1],
    [793, 1767, -19, 0.84, 1],
    [1006, 1893, -18, 1.12, -1],
    [1169, 1438, 115, 0.92, 1],
    [1573, 1699, -22, 0.72, -1],
    [1301, 2012, -136, 0.73, 1],
    [301, 1428, 108, 0.85, 1],
    [359, 1762, 122, 1, -1],
    [523, 1931, -121, 1, 1],
    [955, 2007, 130, 0.91, -1],
    [865, 2407, -56, 1.02, 1],
    [395, 2259, 145, 0.82, -1],
    [593, 2309, 3, 0.94, 1],
    [600, 2626, 57, 0.62, -1],
    [275, 2613, -48, 0.96, -1],
    [276, 2770, 189, 0.86, 1],
    [975, 2851, -54, 1.15, 1],
    [513, 2912, 50, 0.75, -1],
    [1209, 2625, -12, 0.87, -1],
    [1246, 2201, -135, 0.88, 1],
  ]) {
    sprig(x, y, angle, scale, flip)
  }
  for (const [x, y, angle, sign] of [[1529, 0, -145, 1], [1042, 383, 200, -1], [1380, 806, 191, -1], [1168, 1361, 143, -1], [687, 1194, 19, 1], [1486, 1658, 32, -1], [740, 1520, 203, 1], [1189, 2008, -125, 1], [430, 1859, 24, 1], [421, 2298, -14, 1], [618, 2385, 127, 1], [837, 2696, 131, -1], [1171, 2305, 135, 1], [475, 2626, -155, 1]]) {
    saz(x, y, angle, 1.1, sign, lapis)
  }
  for (const [x, y, size] of [[1256, 191, 55], [1098, 933, 60], [1424, 1194, 63], [1420, 605, 54], [851, 1566, 57], [468, 1330, 50], [1130, 1817, 57], [1020, 2400, 59], [790, 2526, 50], [216, 2210, 61], [621, 2840, 73]]) {
    rose(x, y, size, flax, coral, 6)
  }
  rose(1742, 489, 48, flax, red, 6)
  rose(1400, 196, 67, honey, plum, 6)
  rose(1366, 1367, 107, sky, red)
  rose(0, 2451, 121, pink, lapis, 10)
  rose(890, 2029, 116, flax, lapis, 10)
  rose(1644, 390, 87, sky, blue)
  rose(578, 1657, 84, pink, plum)
  rose(889, 867, 76, sky, plum)
  rose(415, 2554, 90, sky, jade)
  lotus(1295, 0, -90, 1.14, pink)
  lotus(1365, 850, -63, 1.05, flax, plum)
  lotus(1506, 1756, 219, 1.17, pink)
  lotus(475, 2031, 149, 0.87, sky, plum)
  lotus(1054, 2736, 159, 1.17, pink)
  lotus(0, 2791, 180, 1.22, sky, plum)
  // The corner grows back into the field in ivory and indigo, echoing the central scallops.
  a.path('M690 3100Q930 2930 1181 2971C1131 2804 1380 2874 1281 2646C1450 2709 1353 2497 1489 2478Q1452 2298 1351 2180Q1556 2186 1583 1965Q1736 2023 1682 1816Q1826 1741 1814 1454L2022 1415V3210Z', flax, [ink, 49], [honey, 32], [blue, 21], [straw, 6])
  a.path('M1013 3100Q1400 2937 1390 2743Q1542 2694 1560 2498Q1642 2453 1492 2275Q1681 2230 1658 2089Q1743 2115 1909 1807V3100Z', blue, [coral, 30], [ink, 15], [honey, 5])
  vine('M1436 3090Q1767 2790 1587 2605Q1515 2487 1678 2368Q1826 2264 1756 2114', sky)
  tendril(1519, 2919, 49, 0.87, -1)
  tendril(1709, 2610, 185, 0.72, 1)
  sprig(1639, 2827, 78, 0.79)
  rose(1492, 2918, 80, pink, plum)
  lotus(1690, 2512, -28, 0.84, sky)
  rose(1768, 2271, 62, flax, red)
  saz(1392, 2801, -161, 0.75, 1, plum)
  lotus(1700, 2875, -51, 0.79, pink, plum)
  for (const [x, y] of [[1164, 3011], [1311, 2909], [1368, 2723], [1495, 2556], [1461, 2283], [1601, 2092], [1765, 1906]]) {
    rose(x, y, 42, coral, blue, 6)
  }
  // Pendant, joined through a small octofoil.
  a.path('M-40 1343H40Q42 1548 161 1560Q266 1542 238 1654C418 1781 197 1878 244 1936Q53 1921 0 2160L-40 2034Z', blue, [ink, 44], [flax, 28], [straw, 14], [red, 7])
  vine('M0 1963Q165 1931 176 1744Q184 1611 70 1669', sky)
  tendril(166, 1751, 54, 0.44, 1)
  leaf(166, 1834, 32, 0.7)
  rose(158, 1637, 53, flax, coral, 6)
  rose(0, 1985, 57, sky, blue)
  rose(0, 1508, 86, pink, blue)
  lotus(0, 1794, 180, 1.02, pink, plum)
  // A stepped series of fine outlines, from a plait at the toe to the inlaid lobes at the heart.
  const silk = new Path2D('M-100 1396L0 1449Q65 1351 133 1385C139 1268 299 1328 294 1160C366 1087 470 1193 485 994Q567 906 706 976Q695 814 801 796C910 786 845 644 833 615Q880 523 944 536C887 397 1053 393 995 256Q940 118 1112 0L985 -153H-100Z')
  a.path(silk, blue, [ink, 67], [flax, 54], [straw, 39], [ink, 26], [lapis, 16], [sky, 6])
  ctx.setLineDash([2, 17])
  a.path(silk, null, [pearl, 8])
  ctx.setLineDash([])
  vine('M0 1210C198 1043 68 875 359 821Q688 759 590 511C508 308 815 186 832 371Q843 458 762 448 M534 0 C845 42 892 232 807 593C763 785 420 587 352 961C295 1180 10 1261 0 1160', honey)
  vine('M964 0C860 210 642 147 552 257Q408 440 592 588Q730 726 480 773 M0 1071Q317 779 245 590', sky)
  tendril(186, 1146, -106, 0.91, 1)
  tendril(499, 734, 28, 0.83, 1)
  tendril(868, 472, 145, 0.73, 1)
  tendril(812, 250, -20, 0.73, 1)
  tendril(356, 763, 50, 0.65, 1)
  sprig(849, 345, -50, 0.69, -1)
  sprig(338, 971, 65, 0.67, -1)
  sprig(816, 600, 217, 0.7)
  sprig(186, 1097, -43, 0.66)
  saz(761, 150, 112, 0.89, -1, coral)
  saz(497, 762, -116, 0.89, -1, coral)
  saz(612, 782, -34, 0.83, -1, sage)
  saz(925, 0, -118, 0.86, 1, jade)
  leaf(307, 900, 164)
  rose(790, 391, 81, pink, plum)
  rose(637, 875, 69, flax, coral)
  rose(186, 1229, 49, flax, jade, 6)
  lotus(707, 609, 123, 0.76, flax, red)
  lotus(0, 1166, 180, 1.05, flax, red)
  lotus(862, 0, 90, 0.92, flax, red)
  lotus(324, 946, 164, 0.76, sky, plum)
  lotus(629, 258, 105, 0.64, sky, plum)
  a.path('M-62 965L0 989C34 777 208 879 198 702Q362 796 365 612C561 624 459 443 650 427Q546 294 639 249Q554 107 704 0L700 -96H-62Z', flax, [ink, 48], [honey, 33], [plum, 19], [coral, 9])
  vine('M0 878Q225 574 418 458Q552 355 548 0', coral, 11)
  vine('M0 942Q168 825 169 663C184 452 382 569 411 400Q451 129 654 0', lapis, 6)
  tendril(260, 561, -3, 0.52, -1)
  tendril(473, 215, 0, 0.61, -1)
  tendril(157, 711, -137, 0.5, 1)
  leaf(578, 144, 84, 0.74, blue)
  leaf(188, 694, 155, 0.84)
  leaf(343, 511, -12, 0.76, coral)
  rose(133, 797, 31, pink, jade, 6)
  rose(433, 505, 40, coral, blue, 6)
  rose(528, 151, 36, pink, plum, 6)
  lotus(0, 742, 180, 0.98, sky, red)
  lotus(487, 330, 124, 0.71, coral)
  rose(267, 567, 85, lapis, pink)
  rose(532, 0, 92, pink, blue)
  saz(526, 210, 41, 0.6, -1, lapis)
  a.path('M-36 518L0 592Q112 457 198 470Q226 322 327 328Q302 220 408 154L363 72L431 0L350 -128H-36Z', plum, [ink, 36], [straw, 24], [blue, 13], [flax, 5])
  for (let n = 0; n <= 6; n++) {
    a.place(0, 0, () => {
      a.path('M0 107Q-104 272 0 397Q104 272 0 107Z', n % 2 ? lapis : red, [ink, 18], [honey, 10], [flax, 4])
      a.path('M0 184Q-47 290 0 348Q47 290 0 184', n % 2 ? sky : coral)
      a.oval(0, 272, 13, 30, ink, [flax, 6])
    }, -n * 15, 0.74, (1.21 - 0.055 * n) * (n % 2 ? 0.86 : 1))
  }
  for (const [x, y] of [[65, 431], [162, 330], [280, 252], [338, 53]]) {
    rose(x, y, 29, pink, blue, 6)
  }
  rose(0, 0, 172, flax, sky, 12)
  rose(0, 0, 97, pink, red)
  // Wide indigo main stripe, two differently wound guard vines and a dark overcast selvage.
  const frame = (inset: number, dye: string, line: number) => {
    const path = new Path2D
    path.rect(-2400 + inset, -3600 + inset, 4800 - inset * 2, 7200 - inset * 2)
    a.path(path, null, [dye, line])
  }
  frame(293, ink, 594)
  frame(298, blue, 538)
  frame(289, red, 388)
  frame(289, honey, 372)
  frame(289, ink, 358)
  frame(289, sky, 342)
  frame(289, blue, 329)
  for (const inset of [68, 530]) {
    frame(inset, honey, 88)
    frame(inset, plum, 74)
    frame(inset, inset < 100 ? red : flax, 60)
  }
  frame(581, straw, 6)
  frame(16, plum, 32)
  frame(17, coral, 5)
  function band(span: number) {
    for (const [y, links, dye] of [[68, Math.round((span - 68) / 88), honey], [530, Math.round((span - 530) / 76), lapis]] as const) {
      const pitch = (span - y) / links
      for (let i = 0; i < links; i++) {
        a.place(i * pitch, y, () => {
          a.path('M0 0 Q50 48 100 0 M30 17 Q34 -13 56 -15 Q55 13 30 17', dye, [dye, 6])
          a.path('M-20 0L0 -22L20 0L0 22Z', y === 68 ? sky : coral, [ink, 6], [honey, 3])
        }, 0, pitch / 100, i % 2 ? -1 : 1)
      }
    }
    // Alternating palmettes and rosettes. Each stem meets the next across a small carnation.
    const count = span > 3000 ? 8 : 5
    const pitch = (span - 290) / count
    for (let i = 0; i < count; i++) {
      a.place(i * pitch, 290, () => {
        vine('M0 0C123 0 165 144 281 87Q337 57 400 0', flax)
        vine('M0 0Q154 -154 226 -110C301 -66 290 67 400 0', sage, 10)
        vine('M0 -66 Q111 -136 148 -35Q213 96 298 6Q343 -62 393 -62', honey, 5)
        sprig(302, 26, -32, 0.67, -1)
        leaf(135, 15, 164, 0.87, sky)
        saz(252, 104, -73, 0.75, 1, coral)
        rose(208, -95, 51, pink, red, 6)
        rose(206, 3, 39, flax, lapis)
      }, 0, pitch / 400, i % 2 ? -1 : 1)
    }
    for (let i = 0; i < count; i++) {
      if (i % 2) {
        rose(i * pitch, 292, 125, sky, red, 10)
        rose(i * pitch, 292, 62, flax, coral, 6)
      } else {
        lotus(i * pitch, 305, 0, 1, pink, plum)
      }
    }
  }
  a.place(0, 3600, () => band(2400), 0, 1, -1)
  a.place(2400, 0, () => band(3600), 90)
  rose(2110, 3310, 149, honey, plum, 12)
  rose(2110, 3310, 90, sky, red)
  rose(1870, 3070, 31, red, honey)
  rose(2332, 3532, 32, flax, sky)
}

export default {
  name: 'Isfahan – the madder garden',
  quarter: true,
  draw,
  height: siennaRugThickness,
  fringe: {
    spacing: 0.025,
    length: 0.106,
    color: 0xAA_A1_8F,
  },
} satisfies Design
