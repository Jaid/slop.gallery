import type {Cut} from './Cloth.ts'
import type Draft from './Draft.ts'
import type {Node} from 'three/webgpu'

import {time, vec2} from 'three/tsl'

import {halfDepth, halfWidth} from './Cloth.ts'
import woven from './woven.ts'

const abyss = '#081439'
const blue = '#122d66'
const cobalt = '#145399'
const teal = '#158aa2'
const surf = '#6bdbd8'
const pearl = '#efe5c3'
const gold = '#ffb741'
const ember = '#fc511d'
const scarlet = '#c22232'
const plum = '#661841'
/** A tufted pool. The lobes are cut all the way through the backing, not a transparent decal. */
const pool: Cut = inset => Array.from({length: 288}, (_, i) => {
  const t = i * Math.PI / 144
  const crest = 125 + 23 * Math.sin(3 * t + 0.6) - 74 * Math.cos(6 * t - 0.5) + 27 * Math.sin(12 * t)
  return [(halfWidth - crest - inset) * Math.cos(t), (halfDepth - crest - inset) * Math.sin(t)]
})
function lily(a: Draft, x: number, y: number, size: number) {
  a.place(x, y, () => {
    a.turn(9, () => a.path('M0 0 Q-89 -65 0 -162 Q89 -65 0 0Z', plum, [abyss, 18], [gold, 6]))
    a.place(0, 0, () => a.turn(9, () => {
      a.path('M0 0 Q-80 -40 0 -134 Q80 -40 0 0Z', '#ff7899', [plum, 9], [pearl, 4])
      a.path('M0 -10 L0 -99 Q40 -49 0 -10Z', scarlet)
    }), 20)
    a.turn(9, () => a.path('M0 0 Q-50 -43 0 -89 Q50 -43 0 0Z', pearl, [plum, 5]))
    a.oval(0, 0, 33, 33, gold, [plum, 8])
    a.turn(9, () => a.oval(0, -42, 5, 11, gold))
  }, 0, size)
}
function water(a: Draft) {
  for (const [inset, dye] of [[-16, abyss], [16, gold], [30, blue], [54, teal], [78, surf], [88, cobalt], [116, blue], [175, cobalt], [276, blue], [370, abyss]] as const) {
    a.path(a.outline(pool, inset), dye)
  }
  a.ctx.clip(a.outline(pool, 88))
  // Combed waves bend in opposite directions on the two banks. Leave the deep water open between them.
  a.turn(2, () => {
    a.path('M-1443 -262 C-1133 -955 -594 -1284 -93 -963 C506 -636 694 -830 781 -649 C389 -847 276 -448 -356 -704 C-939 -939 -964 -380 -1265 -234Z', cobalt, [blue, 28])
    a.path('M-1366 -357 C-1269 -854 -625 -1150 -228 -971 S398 -690 704 -818 Q426 -566 27 -733 C-895 -1143 -823 -622 -1111 -461Z', teal)
    a.path('M-1404 -313 C-1249 -774 -778 -926 -636 -811 C-576 -764 -646 -675 -702 -718 Q-749 -759 -675 -772 Q-758 -832 -850 -721 Q-757 -763 -736 -681 Q-786 -725 -894 -610 Q-823 -652 -807 -567 Q-865 -616 -926 -507 Q-1031 -358 -1404 -313Z', surf, [blue, 12])
    a.path('M-1353 -424 Q-912 -642 -905 -735 Q-1042 -686 -1353 -424Z M-569 -977 Q-322 -1003 -101 -843 Q-413 -968 -569 -977Z', pearl)
    for (let i = 0; i < 4; i++) {
      a.place(-i * 43, i * 18, () => a.path('M-1281 -396 Q-1049 -492 -984 -639 Q-1005 -526 -1281 -396Z', teal))
    }
    for (let i = 0; i < 4; i++) {
      a.place(0, 22 * i, () => a.path('M-963 -311 C-497 -981 166 -390 681 -657', null, [i === 0 ? gold : cobalt, i === 0 ? 9 : 5]))
    }
  })
  a.turn(2, () => {
    for (const [x, y, r] of [[-728, -879, 19], [-531, -835, 31], [-552, -768, 14], [-1062, 167, 12], [-945, 349, 32], [-1170, 320, 21], [-619, -601, 15]]) {
      a.oval(x, y, r, r, blue, [surf, 8])
      a.oval(x - r * 0.27, y - r * 0.38, r * 0.3, r * 0.21, pearl)
    }
    // Scrolled lily pads and three lengths of metallic thread radiating out of each flower.
    a.path('M-1313 42 C-1675 -133 -1371 -505 -1127 -335 L-1181 -212 L-1067 -292 Q-920 -96 -1313 42Z M-1229 11 Q-960 73 -971 279 Q-1264 361 -1229 11Z', teal, [blue, 24], [surf, 8])
    a.path('M-1321 61 Q-1396 -164 -1239 -272 M-1321 61 Q-1231 -85 -1104 -92 M-1210 34 Q-1171 185 -1023 240', null, [surf, 10])
    a.path('M-1335 35 C-833 -166 -987 -775 -283 -619 M-1344 61 Q-930 80 -930 -282 M-1304 97 Q-889 183 -873 502', null, [abyss, 27], [gold, 9])
    for (const [x, y] of [[-283, -619], [-930, -282], [-873, 502]]) {
      a.oval(x, y, 16, 16, pearl, [gold, 8])
    }
    lily(a, -1341, 47, 1.33)
    lily(a, -1068, -375, 0.71)
    for (const [x, y, r] of [[-1184, -182, 0.8], [-1276, 289, 0.51], [-982, 11, 0.94], [-984, -156, 0.4], [-773, 579, 0.62], [-13, 36, 0.57], [-275, -226, 0.59], [-124, 302, 0.41]]) {
      a.place(x, y, () => a.path('M-48 0 Q-4 -5 0 -76 Q4 -5 48 0 Q4 5 0 76 Q-4 5 -48 0Z', pearl, [gold, 5]), 12, r)
    }
  })
}
/** One curved carp, nose toward the left, its tail trailing down. The pair trade colors, not just orientation. */
function carp(a: Draft, sun: boolean) {
  const fins = sun ? scarlet : '#387ae6'
  const scales = sun ? ember : pearl
  const ink = sun ? plum : blue
  const silk = sun ? gold : surf
  const fin = (shape: string, ribs: string) => {
    a.path(shape, fins, [abyss, 21], [silk, 10])
    a.path(ribs, null, [sun ? gold : pearl, 7])
  }
  // A forked veil, two pectoral fans and the ventral fins.
  fin('M310 230 C443 366 784 287 682 632 Q636 530 470 518 Q650 712 242 888 Q437 691 304 527 Q229 417 310 230Z', 'M339 355 Q496 447 629 520 M391 365 Q581 436 606 478 M308 387 C317 497 524 552 375 744 M300 411 Q530 688 281 858 M380 467 Q587 556 465 699')
  fin('M475 -487 Q689 -816 869 -373 Q771 -429 738 -381 Q729 -340 625 -281Z', 'M562 -466 Q654 -549 807 -417 M571 -431 Q695 -505 746 -402 M593 -407 Q678 -447 725 -361')
  fin('M397 -378 C166 -434 29 -165 204 -92 Q198 -202 398 -175Z', 'M352 -344 Q181 -312 180 -164 M358 -300 Q249 -288 214 -199 M360 -260 Q326 -256 254 -214')
  fin('M606 -52 Q762 7 650 240 Q649 175 536 101Z M441 -5 Q246 -59 236 114 Q312 49 424 105Z', 'M644 32 L673 137 M614 68 L648 145 M388 31 Q298 14 264 74')
  // Long barbels lead the eye into the next turn of the pool.
  a.path('M136 -638 C76 -789 -85 -741 -65 -846 M132 -578 Q145 -487 18 -496 Q-68 -515 -33 -393', null, [abyss, 24], [gold, 10])
  const body = new Path2D('M117 -609 C127 -770 380 -766 559 -553 C858 -177 507 95 366 308 Q322 355 281 303 C251 123 455 23 377 -185 C321 -351 110 -495 117 -609Z')
  a.path(body, scales, [abyss, 31], [gold, 11])
  a.ctx.save()
  a.ctx.clip(body)
  a.path('M24 -707 Q269 -684 191 -595 Q175 -483 285 -518 Q367 -540 341 -613 Q297 -704 425 -758Z M334 -474 Q334 -537 433 -593 Q536 -577 535 -482 Q544 -405 643 -370 L577 -281 Q381 -252 468 -397 Q396 -354 334 -474Z M321 -257 Q483 -195 428 -119 Q497 20 326 130Z M505 18 Q670 -57 634 196 L421 296 Q350 164 464 143Z', sun ? pearl : ink)
  a.path('M372 -676 Q450 -755 609 -603 Q528 -461 418 -553Z M525 -115 Q574 -260 700 -186 L659 -47 Q528 34 525 -115Z M279 198 Q412 173 407 319 L270 361Z', sun ? scarlet : gold)
  // Offset, articulated rows of scales following the bend of the spine.
  for (let i = 0; i < 15; i++) {
    const t = i / 14
    const x = 440 + 143 * Math.sin(t * 3.9)
    a.place(x, -472 + t * 781, () => {
      for (let j = -5; j < 5; j++) {
        a.place((j + i % 2 * 0.5) * 69, 0, () => a.path('M-34 -11 Q0 54 34 -11', null, [sun ? scarlet : cobalt, 9], [sun ? gold : surf, 4]))
      }
    }, -31 * Math.cos(t * 3.9))
  }
  a.ctx.restore()
  // Overlap the body with individual rays of the trailing veil, softening the joint.
  a.path('M313 254 Q335 355 485 438 Q355 392 288 304 Q298 403 401 536 Q316 473 268 378Z', fins)
  a.path('M295 269 Q317 388 526 462 M294 317 Q310 399 389 496', null, [silk, 9])
  // Gill cover, dorsal ribbon and painted eyes with pearl catches.
  a.path('M318 -405 Q464 -405 523 -584', null, [ink, 22], [gold, 8])
  fin('M479 -399 Q765 -239 465 86 Q581 -107 479 -399Z', 'M529 -322 Q652 -186 530 -37')
  for (const [x, y] of [[284, -686], [186, -516]]) {
    a.oval(x, y, 29, 24, abyss, [gold, 10])
    a.oval(x - 9, y - 6, 9, 9, pearl)
  }
  a.path('M134 -637 Q156 -601 148 -559', null, [ink, 15])
}
/** One revolution in 24 s of world time. In the rotating frame a traveling bend widens toward each tail. */
function current(p: Node<'vec2'>) {
  const angle = time.mul(2 * Math.PI / 24)
  const c = angle.cos()
  const s = angle.sin()
  // Bias their orbit toward the fire so the sofa doesn’t hide the fish on the near bank.
  const y = p.y.add(0.13)
  const q = vec2(p.x.mul(c).sub(y.mul(s)), p.x.mul(s).add(y.mul(c))).div(0.89)
  const side = q.x.sign()
  const along = q.y.mul(side)
  const flex = along.mul(5.1).sub(angle.mul(16)).add(side).sin()
  const bend = flex.mul(along.smoothstep(-0.55, 0.73).mul(0.103).add(0.011))
  // Fade the displacement, not the phase, where the barbels cross the centerline. The steepest change is 1.5 × 0.114 / 0.3 < 1, so the weave can’t fold over itself.
  const free = q.x.abs().smoothstep(0.1, 0.4)
  return vec2(q.x.add(bend.mul(side).mul(free)), q.y)
}

export default woven({
  name: 'Floating world',
  cut: pool,
  draw: water,
  brocade: {
    draw(a) {
      a.turn(2, i => carp(a, i === 0))
    },
    offset: current,
  },
})
