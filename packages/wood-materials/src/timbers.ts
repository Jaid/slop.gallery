import type {Timber} from './WoodFinish.ts'

import hsl from 'okhsl'

import WoodColor from './WoodColor.ts'

/** American black walnut: chocolate brown, its rings close and soft, its pores open. */
export const walnut: Timber = {
  title: 'Walnut',
  color: new WoodColor({
    light: hsl.integer(56, 53, 33),
    dark: hsl.integer(56, 48, 18),
    ring: hsl.integer(49, 43, 10),
  }),
  rings: 180,
  streaks: 1,
  meander: 5,
  pores: 0.6,
}
/** White oak, quartersawn so its silvery medullary rays fleck the rings. */
export const oak: Timber = {
  title: 'Oak',
  color: new WoodColor({
    light: hsl.integer(73, 51, 60),
    dark: hsl.integer(72, 57, 46),
    ring: hsl.integer(65, 54, 31),
  }),
  growth: 'porous',
  rings: 145,
  streaks: 0.4,
  meander: 5,
  pores: 0.8,
  rays: 0.8,
}
/** Gaboon ebony, nearly black, its fine rings barely showing. */
export const ebony: Timber = {
  title: 'Ebony',
  color: new WoodColor({
    light: hsl.integer(48, 14, 11),
    dark: hsl.integer(56, 12, 6),
    ring: hsl.integer(73, 18, 3),
  }),
  rings: 220,
  streaks: 0.8,
  meander: 5,
  pores: 0.2,
}
/** Knotty pine, pale and broad-ringed. */
export const pine: Timber = {
  title: 'Pine',
  color: new WoodColor({
    light: hsl.integer(71, 51, 72),
    dark: hsl.integer(68, 58, 57),
    ring: hsl.integer(62, 65, 39),
  }),
  growth: 'soft',
  rings: 115,
  streaks: 0.3,
  meander: 5,
  pores: 0.2,
  knots: 0.7,
}
/** Walnut burl: clusters of eyes the rings swirl round. */
export const burlWalnut: Timber = {
  title: 'Burl walnut',
  color: new WoodColor({
    light: hsl.integer(60, 59, 43),
    dark: hsl.integer(58, 61, 23),
    ring: hsl.integer(51, 48, 11),
  }),
  rings: 210,
  streaks: 1,
  meander: 5,
  pores: 0.4,
  burl: 1,
}
/** Hinoki cypress, pale and close-grained, nearly without pores. */
export const hinoki: Timber = {
  title: 'Hinoki',
  color: new WoodColor({
    light: hsl.integer(82, 49, 84),
    dark: hsl.integer(82, 46, 75),
    ring: hsl.integer(75, 49, 63),
  }),
  growth: 'soft',
  rings: 210,
  streaks: 0.2,
  meander: 5,
  pores: 0.1,
}
/** Sweet chestnut, warm and coarse-pored like oak, without its rays. */
export const chestnut: Timber = {
  title: 'Chestnut',
  color: new WoodColor({
    light: hsl.integer(65, 61, 56),
    dark: hsl.integer(60, 61, 39),
    ring: hsl.integer(58, 60, 24),
  }),
  growth: 'porous',
  rings: 125,
  streaks: 0.4,
  meander: 5,
  pores: 0.8,
}
/** Honey teak, its latewood thin and dark, mottled by its oil. */
export const teak: Timber = {
  title: 'Teak',
  color: new WoodColor({
    light: hsl.integer(66, 67, 57),
    dark: hsl.integer(62, 64, 47),
    ring: hsl.integer(48, 70, 21),
  }),
  growth: 'porous',
  rings: 235,
  streaks: 0.7,
  meander: 6,
  pores: 0.4,
}
/** European beech, pale and even, flecked by fine rays. */
export const beech: Timber = {
  title: 'Beech',
  color: new WoodColor({
    light: hsl.integer(73, 53, 83),
    dark: hsl.integer(71, 47, 73),
    ring: hsl.integer(67, 46, 63),
  }),
  rings: 155,
  streaks: 0.2,
  meander: 8,
  pores: 0.3,
  rays: 0.3,
}
/** Western red cedar, soft and straight-grained. */
export const cedar: Timber = {
  title: 'Cedar',
  color: new WoodColor({
    light: hsl.integer(63, 49, 48),
    dark: hsl.integer(55, 48, 31),
    ring: hsl.integer(55, 39, 22),
  }),
  growth: 'soft',
  rings: 155,
  streaks: 0.7,
  meander: 5,
  pores: 0.3,
}
/** Ash, as tool handles are turned from: tough, with bold rings. */
export const ash: Timber = {
  title: 'Ash',
  color: new WoodColor({
    light: hsl.integer(67, 50, 55),
    dark: hsl.integer(60, 50, 34),
    ring: hsl.integer(58, 44, 21),
  }),
  growth: 'porous',
  rings: 155,
  streaks: 0.5,
  meander: 8,
  pores: 0.7,
}
/** Cherry, warm red and fine. */
export const cherry: Timber = {
  title: 'Cherry',
  color: new WoodColor({
    light: hsl.integer(53, 67, 55),
    dark: hsl.integer(49, 67, 40),
    ring: hsl.integer(46, 70, 24),
  }),
  rings: 155,
  meander: 8,
  pores: 0.3,
}
/** Pitch pine, resinous and dark, its rings bold. */
export const pitchPine: Timber = {
  title: 'Pitch pine',
  color: new WoodColor({
    light: hsl.integer(48, 70, 32),
    dark: hsl.integer(44, 67, 16),
    ring: hsl.integer(44, 56, 12),
  }),
  growth: 'soft',
  rings: 155,
  streaks: 0.4,
  meander: 8,
  pores: 0.5,
}
/** Honduras mahogany, reddish brown, its rings quiet and its figure ribboned. */
export const mahogany: Timber = {
  title: 'Mahogany',
  color: new WoodColor({
    light: hsl.integer(43, 69, 44),
    dark: hsl.integer(40, 71, 30),
    ring: hsl.integer(40, 71, 18),
  }),
  rings: 170,
  meander: 4,
  pores: 0.6,
}
/** Sapele, a mahogany cousin whose interlocked grain shows as bold ribbon stripes. */
export const sapele: Timber = {
  title: 'Sapele',
  color: new WoodColor({
    light: hsl.integer(45, 66, 43),
    dark: hsl.integer(44, 68, 27),
    ring: hsl.integer(42, 65, 17),
  }),
  rings: 220,
  streaks: 0.9,
  meander: 3,
  pores: 0.5,
}
/** Hard maple, creamy and close, nearly without figure. */
export const maple: Timber = {
  title: 'Maple',
  color: new WoodColor({
    light: hsl.integer(81, 48, 85),
    dark: hsl.integer(80, 44, 77),
    ring: hsl.integer(75, 45, 67),
  }),
  rings: 195,
  streaks: 0.25,
  meander: 7,
  pores: 0.1,
  rays: 0.1,
}
/** Bird’s-eye maple, pale and dotted all over with tiny eyes. */
export const birdseyeMaple: Timber = {
  title: 'Bird’s-eye maple',
  color: new WoodColor({
    light: hsl.integer(82, 52, 83),
    dark: hsl.integer(77, 49, 71),
    ring: hsl.integer(72, 53, 57),
  }),
  rings: 195,
  streaks: 0.25,
  meander: 7,
  pores: 0.1,
  burl: 0.4,
}
/** Birch, pale yellow, its rings faint and wavy. */
export const birch: Timber = {
  title: 'Birch',
  color: new WoodColor({
    light: hsl.integer(81, 48, 83),
    dark: hsl.integer(80, 46, 74),
    ring: hsl.integer(76, 47, 64),
  }),
  rings: 130,
  streaks: 0.25,
  meander: 9,
  pores: 0.2,
}
/** Spruce as for a violin’s top: pale, its fine rings straight and even. */
export const spruce: Timber = {
  title: 'Spruce',
  color: new WoodColor({
    light: hsl.integer(82, 51, 86),
    dark: hsl.integer(83, 46, 78),
    ring: hsl.integer(72, 50, 61),
  }),
  growth: 'soft',
  rings: 235,
  streaks: 0.15,
  meander: 2,
  pores: 0.1,
}
/** Douglas fir, its orange late wood standing out in broad, hard bands. */
export const douglasFir: Timber = {
  title: 'Douglas fir',
  color: new WoodColor({
    light: hsl.integer(65, 56, 70),
    dark: hsl.integer(62, 60, 58),
    ring: hsl.integer(50, 71, 40),
  }),
  growth: 'soft',
  rings: 145,
  streaks: 0.4,
  meander: 6,
  pores: 0.2,
  knots: 0.2,
}
/** Larch, reddish, bold-ringed and knotty. */
export const larch: Timber = {
  title: 'Larch',
  color: new WoodColor({
    light: hsl.integer(60, 59, 63),
    dark: hsl.integer(56, 62, 50),
    ring: hsl.integer(48, 69, 31),
  }),
  growth: 'soft',
  rings: 135,
  streaks: 0.4,
  meander: 7,
  pores: 0.2,
  knots: 0.5,
}
/** Coast redwood, a soft brick red with even rings. */
export const redwood: Timber = {
  title: 'Redwood',
  color: new WoodColor({
    light: hsl.integer(41, 66, 47),
    dark: hsl.integer(41, 67, 36),
    ring: hsl.integer(39, 71, 24),
  }),
  growth: 'soft',
  rings: 155,
  streaks: 0.4,
  meander: 5,
  pores: 0.2,
}
/** Elm, coarse-pored, its interlocked grain wandering wildly. */
export const elm: Timber = {
  title: 'Elm',
  color: new WoodColor({
    light: hsl.integer(64, 50, 55),
    dark: hsl.integer(60, 52, 39),
    ring: hsl.integer(58, 54, 24),
  }),
  growth: 'porous',
  rings: 100,
  streaks: 0.6,
  meander: 12,
  pores: 0.9,
}
/** Olive, cream streaked wildly with dark brown. */
export const olive: Timber = {
  title: 'Olive',
  color: new WoodColor({
    light: hsl.integer(79, 50, 75),
    dark: hsl.integer(75, 54, 52),
    ring: hsl.integer(67, 53, 20),
  }),
  rings: 145,
  streaks: 1.4,
  meander: 14,
  pores: 0.2,
}
/** Zebrawood, straw pale between narrow, nearly black stripes. */
export const zebrawood: Timber = {
  title: 'Zebrawood',
  color: new WoodColor({
    light: hsl.integer(82, 49, 77),
    dark: hsl.integer(78, 50, 61),
    ring: hsl.integer(59, 51, 13),
  }),
  growth: 'soft',
  rings: 200,
  streaks: 0.5,
  meander: 2,
  pores: 0.4,
}
/** Wenge, dark coffee brown laced with black, its pores open. */
export const wenge: Timber = {
  title: 'Wenge',
  color: new WoodColor({
    light: hsl.integer(58, 34, 31),
    dark: hsl.integer(55, 33, 21),
    ring: hsl.integer(51, 25, 7),
  }),
  rings: 260,
  streaks: 0.8,
  meander: 3,
  pores: 0.9,
}
/** Padauk, a vivid red-orange. */
export const padauk: Timber = {
  title: 'Padauk',
  color: new WoodColor({
    light: hsl.integer(37, 85, 50),
    dark: hsl.integer(35, 86, 38),
    ring: hsl.integer(34, 85, 24),
  }),
  rings: 180,
  meander: 4,
  pores: 0.6,
}
/** Purpleheart, a deep aubergine violet. */
export const purpleheart: Timber = {
  title: 'Purpleheart',
  color: new WoodColor({
    light: hsl.integer(351, 52, 36),
    dark: hsl.integer(349, 54, 26),
    ring: hsl.integer(348, 55, 16),
  }),
  rings: 195,
  meander: 4,
  pores: 0.4,
}
/** East Indian rosewood, purplish brown streaked with black. */
export const rosewood: Timber = {
  title: 'Rosewood',
  color: new WoodColor({
    light: hsl.integer(42, 60, 30),
    dark: hsl.integer(39, 59, 19),
    ring: hsl.integer(34, 48, 8),
  }),
  rings: 220,
  streaks: 1.4,
  meander: 7,
  pores: 0.5,
}
/** Cocobolo, orange-red with wild black streaks, oily and close. */
export const cocobolo: Timber = {
  title: 'Cocobolo',
  color: new WoodColor({
    light: hsl.integer(45, 74, 50),
    dark: hsl.integer(40, 76, 34),
    ring: hsl.integer(38, 62, 11),
  }),
  rings: 195,
  streaks: 1.5,
  meander: 10,
  pores: 0.3,
}
/** Bubinga, pinkish red, its grain rippling. */
export const bubinga: Timber = {
  title: 'Bubinga',
  color: new WoodColor({
    light: hsl.integer(37, 67, 44),
    dark: hsl.integer(35, 68, 32),
    ring: hsl.integer(35, 68, 20),
  }),
  rings: 210,
  meander: 9,
  pores: 0.4,
}
/** Iroko, golden brown and coarse, a stand-in for teak. */
export const iroko: Timber = {
  title: 'Iroko',
  color: new WoodColor({
    light: hsl.integer(73, 62, 55),
    dark: hsl.integer(69, 64, 43),
    ring: hsl.integer(65, 62, 29),
  }),
  rings: 155,
  meander: 5,
  pores: 0.8,
}
/** Yew, orange-brown, its rings tight and wavy round small knots. */
export const yew: Timber = {
  title: 'Yew',
  color: new WoodColor({
    light: hsl.integer(57, 66, 60),
    dark: hsl.integer(52, 68, 46),
    ring: hsl.integer(47, 74, 29),
  }),
  growth: 'soft',
  rings: 230,
  streaks: 0.8,
  meander: 10,
  pores: 0.1,
  knots: 0.3,
}
/** Bog oak, blackened by centuries in a peat bog, its rays still flecking it. */
export const bogOak: Timber = {
  title: 'Bog oak',
  color: new WoodColor({
    light: hsl.integer(67, 15, 24),
    dark: hsl.integer(62, 13, 16),
    ring: hsl.integer(67, 11, 9),
  }),
  growth: 'porous',
  rings: 145,
  streaks: 0.5,
  meander: 5,
  pores: 0.8,
  rays: 0.6,
}
/** Holly, the whitest of woods, as inlay stringing is cut from. */
export const holly: Timber = {
  title: 'Holly',
  color: new WoodColor({
    light: hsl.integer(85, 35, 91),
    dark: hsl.integer(85, 30, 86),
    ring: hsl.integer(83, 28, 77),
  }),
  rings: 210,
  streaks: 0.15,
  meander: 6,
  pores: 0.1,
}
/** Pear, a fine, even pinkish tan. */
export const pear: Timber = {
  title: 'Pear',
  color: new WoodColor({
    light: hsl.integer(55, 45, 70),
    dark: hsl.integer(54, 45, 60),
    ring: hsl.integer(53, 48, 47),
  }),
  rings: 180,
  streaks: 0.2,
  meander: 6,
  pores: 0.1,
}
/** Lacewood, quartersawn London plane, its big rays a lace over the whole face. */
export const lacewood: Timber = {
  title: 'Lacewood',
  color: new WoodColor({
    light: hsl.integer(60, 50, 64),
    dark: hsl.integer(58, 52, 51),
    ring: hsl.integer(54, 56, 38),
  }),
  rings: 155,
  meander: 5,
  pores: 0.4,
  rays: 1,
}
/** Amboyna burl, red-orange and swirling with eyes. */
export const amboynaBurl: Timber = {
  title: 'Amboyna burl',
  color: new WoodColor({
    light: hsl.integer(51, 69, 54),
    dark: hsl.integer(46, 73, 35),
    ring: hsl.integer(42, 73, 20),
  }),
  rings: 220,
  meander: 5,
  pores: 0.3,
  burl: 1,
}
