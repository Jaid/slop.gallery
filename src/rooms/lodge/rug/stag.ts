import type {Cut} from './Cloth.ts'
import type Draft from './Draft.ts'

import {halfDepth, halfWidth} from './Cloth.ts'
import woven from './woven.ts'

const bark = '#151c21'
const shadow = '#142c32'
const forest = '#164341'
const spruce = '#26615b'
const mist = '#508586'
const moss = '#96ae82'
const bronze = '#a26035'
const amber = '#e39744'
const honey = '#efc67d'
const oat = '#efe1bf'
/** Clip all four corners like the angled returns of the Lodge’s bay. */
const octagon: Cut = inset => {
  const w = halfWidth - inset
  const h = halfDepth - inset
  const bevel = 546 - (2 - Math.SQRT2) * inset
  return [[-w + bevel, -h], [w - bevel, -h], [w, -h + bevel], [w, h - bevel], [w - bevel, h], [-w + bevel, h], [-w, h - bevel], [-w, -h + bevel]]
}
function fir(a: Draft, x: number, y: number, height: number, dye: string) {
  a.place(x, y, () => {
    a.path('M-3 0 V-80 H3 V0Z M0 -120 L15 -88 L9 -90 L21 -68 L13 -71 L29 -45 L19 -49 L35 -20 L0 -28 L-35 -20 L-19 -49 L-29 -45 L-13 -71 L-21 -68 L-9 -90 L-15 -88Z', dye)
  }, 0, height / 120 * 0.78, height / 120)
}
function landscape(a: Draft) {
  a.ctx.fillStyle = shadow
  a.ctx.fillRect(-halfWidth, -halfDepth, 2 * halfWidth, 2 * halfDepth)
  // Late sun behind the rack. Stagger the peaks and the glints in the water between the two mirrored animals.
  a.oval(0, -417, 500, 500, amber, [bronze, 58], [shadow, 39], [honey, 12])
  a.oval(0, -417, 448, 448, null, [honey, 6])
  a.place(0, -417, () => a.turn(52, () => a.path('M-5 -550 L0 -617 L5 -550Z', amber)))
  a.path('M-678 -415 H-163 L-384 -395 H-743Z M141 -571 H639 L454 -551 H280Z M-196 -275 H466 L220 -251Z M-497 -593 H-26 L-331 -565Z', honey)
  a.path('M-1754 370 V-79 L-1203 -388 L-1011 -264 L-722 -244 L-392 -143 L-120 -379 L47 -231 L175 -313 L524 -18 L848 -242 L988 -270 L1247 -581 L1754 -152 V370Z', mist, [shadow, 13])
  a.path('M-342 -184 L-120 -379 L47 -231 L-65 -268 L-4 -189 L-131 -294 L-196 -203 L-173 -282Z M88 -254 L175 -313 L287 -220 L197 -252 L222 -205 L163 -270Z M1104 -409 L1247 -581 L1452 -406 L1272 -494 L1290 -440 L1230 -498Z', oat)
  a.path('M-434 -104 L-120 -379 L-173 -282 L-229 -155 L-69 -246 L-209 -97 L44 -182 L206 -145 L169 -259 L481 -10 L670 62 L511 206 H-380Z', spruce)
  a.path('M-1777 -180 Q-856 -393 -561 -107 L64 141 L574 -167 L1666 -27 V500 H-1777Z', forest)
  a.mirror(() => {
    for (let i = 0; i < 13; i++) {
      fir(a, 118 + i * 87, 181 - i * 24, 132 + Math.sin(i * 19) * 62 + i * 18, spruce)
    }
    for (const [x, y, h] of [[940, 272, 890], [1210, 237, 1299], [1524, 223, 1082], [1396, 36, 951], [1035, 270, 680]]) {
      fir(a, x, y, h, x > 1300 ? spruce : forest)
    }
    fir(a, 1531, 579, 1287, bark)
    fir(a, 1387, 510, 745, shadow)
    for (const [x, y, size] of [[450, -913, 26], [567, -1015, 16], [1026, -903, 41], [946, -622, 16], [1334, -947, 23], [1072, -793, 17], [837, -1052, 19], [1100, -1048, 18]]) {
      a.place(x, y, () => a.path('M0 -49 L9 -9 L36 0 L9 9 L0 49 L-9 9 L-36 0 L-9 -9Z', honey), 0, size / 36)
    }
  })
  a.path('M-622 109 H661 L472 391 L693 1177 H-751Z', mist)
  a.path('M-390 184 L218 137 L99 212 L370 236 L-187 246 L-418 303 L-278 232Z M-211 522 L179 458 L-13 548 L-247 617 L-303 579Z M-557 946 L403 791 L-360 1018Z', forest)
  for (let i = 0; i < 34; i++) {
    const w = 36 + 62 * Math.cos(i * 8) ** 2 + i * 3
    const x = Math.sin(i * 5) * 65 + Math.sin(i * 0.43) * 91
    const y = 124 + i * 22 + i * i * 0.25
    a.place(x, y, () => a.path(`M${-w} 0 L${w} -7 L${w * 0.35} 8Z`, i % 3 ? honey : moss))
  }
  a.mirror(() => {
    a.path('M18 146 Q397 50 834 -319 L1451 103 L1902 -155 V1354 H245 Q23 930 209 812 L75 781 L338 637 L106 610 L447 469 L-81 404 L329 346 L612 246 L137 213 L347 193Z', shadow)
    for (const [x, y, h] of [[186, 128, 132], [302, 81, 258], [233, 124, 191], [160, 416, 224], [317, 387, 318], [405, 380, 308]]) {
      fir(a, x, y, h, shadow)
    }
    a.path('M256 603 Q807 490 1704 510 V1063 L370 1177 L202 896 L543 754 L302 725 L643 614Z', forest)
    a.path('M366 595 L750 543 L656 592 L1080 553 L861 601 L1210 580 L1120 622 L756 621 L805 601Z', moss)
    a.path('M-711 1263 L-660 1184 L207 986 L501 956 L436 915 L1676 639 V1308Z', shadow)
  })
}
/** A stag in profile, facing left. The darker legs and antler recede behind the pale ones. */
function hart(a: Draft) {
  a.path('M462 -360 Q402 -409 367 -535 Q248 -602 239 -758 Q282 -630 363 -588 Q322 -809 398 -959 Q354 -768 398 -630 Q489 -713 515 -836 Q531 -713 407 -580 Q439 -500 533 -521 Q506 -485 445 -503 L518 -389Z', bronze, [bark, 25], [honey, 6])
  a.path('M596 121 L761 152 Q744 282 703 328 L718 354 L708 386 L735 551 L750 584 L659 584 L684 545 L647 366 L632 342 L638 319Z M1106 125 L1257 61 Q1259 206 1346 321 L1333 356 L1405 513 L1402 553 L1324 553 L1347 513 L1266 379 L1219 351Z', bronze, [bark, 17])
  a.path('M464 -338 Q487 -446 594 -541 Q662 -606 617 -762 Q673 -714 674 -614 Q787 -767 769 -1006 Q846 -861 759 -666 Q881 -727 925 -895 Q947 -729 758 -609 Q872 -610 975 -725 Q949 -594 716 -565 Q636 -557 552 -422 Q648 -489 803 -454 Q608 -451 535 -329Z', honey, [bark, 26], [amber, 8])
  // Brow, long muzzle, breast, lifted foreleg, hollow under the flank and the hock of the planted leg.
  a.path('M254 -278 L321 -337 Q355 -409 478 -411 Q572 -361 645 -238 L767 -103 Q877 -44 1084 -106 Q1219 -165 1305 -59 L1376 -120 Q1371 -16 1317 36 Q1281 151 1210 247 L1204 343 L1174 366 L1094 537 L1103 585 L1002 585 L1041 525 L1102 347 L1054 193 Q909 259 747 214 L646 195 L487 319 L490 435 L451 486 L411 433 L433 290 L542 152 Q465 102 454 -9 L420 20 L435 -62 L407 -38 L421 -186 L378 -209 L288 -201 L254 -233Z', oat, [bark, 23])
  a.path('M479 -377 Q551 -328 623 -212 L723 -99 Q587 -170 542 -271 L546 -203 L448 -308Z M753 -74 Q954 10 1149 -99 L1079 -34 L1148 -55 Q963 28 826 -8Z', honey)
  a.path('M450 -189 Q435 -86 501 -7 L494 -66 L584 33 Q510 16 488 -16 L490 37 L458 3Z M600 124 Q788 32 1027 152 Q830 185 726 133 L747 168 L648 156 L496 278Z M1061 152 Q1110 -5 1259 -6 L1194 41 L1258 24 L1166 221 L1110 323 L1104 172 L1149 91Z', amber)
  a.path('M510 -361 Q583 -422 686 -386 Q617 -290 510 -340Z', honey, [bark, 11])
  a.path('M539 -350 L639 -378 Q591 -333 539 -350Z M257 -278 L307 -288 L284 -245 L256 -242Z M367 -320 Q403 -349 438 -315 Q399 -302 367 -320Z M297 -224 L381 -236 L337 -219Z', bark)
  a.path('M414 433 L433 404 L489 433 L450 486Z M1004 585 L1039 540 L1095 540 L1104 585Z M661 584 L684 546 L733 546 L749 584Z M1324 553 L1347 517 L1404 517 L1402 553Z', bark, [honey, 7])
  a.oval(400, -323, 6, 6, oat)
  for (let i = 0; i < 9; i++) {
    a.oval(752 + i * 33, 38 + 13 * (i % 2), 9, 9, bronze)
  }
  // A low branch of gilt needles comes across the feet, tying the scene into the frame.
  a.path('M247 1107 Q524 791 1227 729 Q1496 669 1565 401', null, [bronze, 22], [honey, 9])
  for (let i = 0; i < 9; i++) {
    const t = (i + 1) / 10
    a.place(247 + 554 * t + 426 * t * t, 1107 - 632 * t + 254 * t * t, () => {
      a.path('M0 0 Q-50 -84 32 -163 Q45 -83 0 0Z M0 0 Q51 104 136 101 Q68 27 0 0Z', spruce, [honey, 7])
      a.oval(41, -21, 12, 12, amber)
    }, -48 + 43 * t, 0.75)
  }
  for (let i = 0; i < 6; i++) {
    const t = i / 6
    a.place(1227 + 538 * t - 200 * t * t, 729 - 120 * t - 208 * t * t, () => {
      a.path('M0 0 Q30 -71 100 -61 Q89 -21 0 0Z M0 0 Q36 50 98 15 Q72 0 0 0Z', spruce, [honey, 7])
    }, -18 - 63 * t)
  }
  a.oval(1565, 401, 21, 21, amber, [honey, 9])
}
function draw(a: Draft) {
  a.path(a.outline(octagon, -20), forest)
  a.path(a.outline(octagon, 28), null, [honey, 13])
  a.path(a.outline(octagon, 86), null, [bark, 83], [bronze, 13])
  const corners = octagon(86)
  for (const [i, [x, y]] of corners.entries()) {
    const [u, v] = corners[(i + 1) % corners.length]
    const count = Math.round(Math.hypot(u - x, v - y) / 139)
    for (let j = 0; j < count; j++) {
      const t = (j + 0.5) / count
      a.place(x + (u - x) * t, y + (v - y) * t, () => a.path('M-40 0 L0 -24 L40 0 L0 24Z', forest, [honey, 8]), 180 * Math.atan2(v - y, u - x) / Math.PI)
    }
  }
  const panel = a.outline(octagon, 152)
  a.ctx.save()
  a.ctx.clip(panel)
  landscape(a)
  a.mirror(() => hart(a))
  a.ctx.restore()
  a.path(panel, null, [bronze, 30], [honey, 14])
}

export default woven({
  name: 'White hart',
  cut: octagon,
  draw,
})
