import type Cartoon from '#src/rooms/sienna/carpet/Cartoon.ts'

import roses from '#src/rooms/sienna/carpet/roses.ts'

import sheet from './sheet.ts'

export const size = {
  width: 1600,
  height: 2000,
}
const ink = '#060e1d'
const lapis = '#193366'
const blue = '#315f91'
const jade = '#11615e'
const celadon = '#4d947c'
const boxwood = '#b7a785'
const coral = '#893140'
const brass = '#c08d46'
export default function aviary() {
  const pixels = sheet(size, a => {
    a.ctx.fillStyle = '#123946'
    a.ctx.fillRect(0, 0, size.width, size.height)
    a.ctx.translate(0, 56)
    a.ctx.scale(1, 0.944)
    garden(a)
    bird(a)
  })
  // The spots with a warm red highlight and little blue are the brass wires, not the boxwood or madder. Give them their own channel before filtering.
  for (let i = 0; i < pixels.length; i += 4) {
    pixels[i + 3] = Math.max(0, Math.min(255, (pixels[i] - pixels[i + 2] - 55) * 4))
  }
  return pixels
}
/** A fan of trailing, eye-spotted tail feathers. */
function train(a: Cartoon) {
  const eye = (x: number, y: number, angle: number, scale: number) => {
    a.place(x, y, () => {
      a.path('M-174 0C-84 -12 -80 -72 0 -72C108 -72 128 65 0 72Q-66 72 -174 0', celadon, [ink, 13], [brass, 6])
      a.oval(0, 0, 62, 54, jade, [ink, 5])
      a.path('M-72 0C-29 -6 -37 -50 12 -46C69 -46 67 46 12 46Q-18 46 -72 0', lapis, [brass, 8])
      a.oval(5, 0, 24, 28, ink, [blue, 8])
      a.oval(9, -9, 9, 8, boxwood)
    }, angle, scale)
  }
  a.path('M418 902C-112 1352 66 2100 1144 1791Q469 1699 462 985Z', jade, [ink, 27], [brass, 10])
  for (const [curve, x, y, angle] of [
    ['Q-342 2156', 1104, 1795, -12],
    ['Q-175 2126', 974, 1694, -10],
    ['Q0 1989', 897, 1575, 0],
    ['Q206 1716', 831, 1491, 0],
    ['Q374 1494', 736, 1414, 12],
    ['Q439 1354', 648, 1329, 23],
  ] as const) {
    a.path(`M450 977${curve} ${x} ${y}`, null, [ink, 63], [lapis, 54], [brass, 6])
    eye(x, y, angle, 0.63)
  }
  for (const [x, y, turn, scale] of [
    [299, 1233, 117, 0.79],
    [234, 1395, 102, 0.84],
    [231, 1553, 80, 0.9],
    [307, 1702, 55, 0.96],
    [457, 1815, 26, 0.96],
    [660, 1861, 6, 1],
    [880, 1844, -10, 0.96],
    [1104, 1795, -12, 0.96],
    [411, 1297, 101, 0.75],
    [386, 1459, 84, 0.85],
    [449, 1612, 58, 0.89],
    [597, 1710, 26, 0.85],
    [790, 1733, 0, 0.89],
    [974, 1694, -10, 0.87],
    [513, 1241, 81, 0.64],
    [520, 1369, 78, 0.71],
    [590, 1500, 40, 0.74],
    [737, 1589, 16, 0.79],
    [897, 1575, 0, 0.75],
  ]) {
    eye(x, y, turn, scale)
  }
}
/** One side of a pair of peacocks looking into the space left for a picture. */
function bird(a: Cartoon) {
  // The head against a sun of radiating slips of brass.
  a.oval(652, 560, 213, 213, lapis, [ink, 32], [brass, 16], [ink, 7])
  for (let i = 0; i < 48; i++) {
    a.place(652, 560, () => {
      a.path('M0 -148L-6 -202H6Z', brass)
      if (!(i % 2)) {
        a.oval(0, -244, 4, 9, brass)
      }
    }, i * 7.5)
  }
  train(a)
  for (const x of [558, 633]) {
    a.place(x, 1092, () => a.path('M0 0L24 114Q86 97 91 129M24 114Q71 104 73 135M24 114Q-5 107 -11 133', null, [ink, 22], [brass, 12]))
  }
  for (let i = 0; i < 7; i++) {
    a.place(621, 532, () => {
      a.path('M0 0L0 -110', null, [ink, 10], [boxwood, 5])
      a.path('M0 -92Q-41 -143 0 -166Q41 -143 0 -92', celadon, [ink, 10], [brass, 4])
      a.oval(0, -134, 9, 17, lapis)
    }, 12 * i - 83, 0.96)
  }
  a.path('M309 1110Q327 916 509 833C746 739 499 655 564 537Q606 461 725 541Q789 553 779 605Q755 575 724 585C583 598 833 758 800 950C774 1108 653 1206 541 1146Q435 1090 309 1110Z', blue, [ink, 24], [brass, 9])
  a.path('M561 1146Q856 1088 688 747C642 645 615 574 728 579C538 637 958 921 704 1114Q643 1166 561 1146', lapis)
  a.path('M706 536Q788 548 779 605Q758 566 714 580L695 566', brass, [ink, 5])
  a.path('M571 568Q611 504 710 552L677 558Q610 567 600 610Q592 595 589 584', boxwood)
  a.oval(651, 550, 20, 17, ink, [brass, 5])
  a.oval(658, 544, 6, 6, boxwood)
  a.path('M606 610Q653 593 653 568Q670 633 606 610', ink)
  // The collar and the folded wing, each quill let into a darker veneer.
  for (let i = 0; i < 4; i++) {
    a.path(`M${613 - i * 15} ${759 + i * 19}Q671 ${843 + i * 25} ${743 + i * 10} ${771 + i * 18}`, null, [ink, 11], [i % 2 ? brass : celadon, 6])
  }
  a.path('M249 1203Q277 1099 421 909C614 663 790 881 661 1007Q601 1086 249 1203Z', lapis, [ink, 19], [brass, 7])
  for (let i = 0; i < 6; i++) {
    a.place(586, 938, () => {
      a.path('M29 -22Q-158 -72 -370 0Q-134 41 29 22Z', i % 2 ? jade : blue, [ink, 9], [brass, 3])
      a.path('M0 0Q-160 -21 -334 0', null, [boxwood, 4])
    }, 1 - 9 * i, 0.65 + i * 0.08, 0.92)
  }
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 5 - i; j++) {
      a.place(460 + i * 51 + j * 28, 898 + j * 39 - i * 22, () => {
        a.path('M31 -30Q-18 -53 -60 0Q-18 52 46 23', i === 2 ? jade : celadon, [ink, 9], [brass, 3])
        a.oval(-12, 0, 20, 8, lapis)
      }, -34)
    }
  }
}
/** The room’s madder garden growing up over the birds. */
function garden(a: Cartoon) {
  const {rose} = roses(a, ink, brass, boxwood)
  const branch = (path: string) => a.path(path, null, [ink, 24], [brass, 10])
  branch('M142 1873C-12 1427 224 1184 620 1207Q1091 1266 1099 1606Q1104 1830 1380 1858Q1471 1885 1517 1822')
  branch('M807 1244C1200 1168 1075 899 929 940Q804 976 863 1078Q927 1153 968 1068')
  branch('M125 1437C391 986 2 631 226 380C463 127 809 111 1016 379C1114 529 1320 379 1241 256Q1169 159 1097 269')
  branch('M167 756C65 336 459 490 377 657Q325 750 260 667M814 223Q1061 -37 1424 241Q1510 285 1488 381')
  const blade = 'M0 0Q-72 -51 -41 -140L-23 -122Q-36 -161 0 -222Q27 -149 34 -131L43 -153Q84 -64 0 0Z'
  for (const [x, y, tilt, scale] of [
    [109, 1661, 2, 0.83],
    [199, 1010, -34, 0.92],
    [199, 935, 42, 0.89],
    [172, 769, 71, 0.55],
    [156, 520, -22, 0.74],
    [232, 391, 58, 0.64],
    [269, 342, -19, 1.15],
    [369, 266, 166, 0.75],
    [581, 189, -65, 0.98],
    [759, 215, 54, 0.89],
    [870, 247, 146, 0.67],
    [959, 318, 46, 0.63],
    [980, 340, 178, 0.86],
    [1237, 393, 136, 0.82],
    [1392, 205, -13, 0.62],
    [1553, 283, 206, 1.13],
    [768, 1233, 159, 0.85],
    [973, 1187, 93, 0.71],
    [910, 962, 18, 0.88],
    [1047, 1422, -142, 0.63],
    [1104, 1611, 35, 0.9],
    [1169, 1707, 146, 1.07],
    [1301, 1832, 15, 0.87],
    [1453, 1862, -44, 0.86],
  ]) {
    a.place(x, y, () => {
      a.path(blade, jade, [ink, 17], [brass, 5])
      a.path('M0 0Q-46 -60 -31 -111L-11 -98L0 -209', celadon)
      a.path('M0 0V-184', null, [ink, 5])
    }, tilt, scale)
  }
  for (const [x, y, r] of [[212, 396, 90], [174, 780, 61], [267, 658, 39], [717, 174, 84], [984, 357, 44], [1117, 254, 67], [1430, 259, 104], [966, 1075, 58], [951, 1307, 93], [1160, 1712, 67], [1475, 1837, 76], [132, 1867, 67]]) {
    rose(x, y, r, coral, boxwood)
  }
}
