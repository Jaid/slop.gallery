import type {BoardLayout, ParquetLayout, Timber, WoodFinish, WoodMaterialOptions} from 'wood-materials'

import hsl from 'okhsl'
import WoodMaterial, {timbers} from 'wood-materials'

/** boards as they are laid, and the timber they are cut from */
export type Boards = {
  layout: BoardLayout
  timber: Timber
}
/** parquet as it is laid, and the timber its blocks are cut from */
export type Parquet = {
  layout: ParquetLayout
  timber: Timber
}

/** pieces of joinery whose grain the geometry bakes in, as `withWoodGrain` does: a full swing of figure from piece to piece and a deeper tooth to their pores */
const turned = (timber: Timber, [dark, light]: readonly [number, number], ring: number): Timber => ({
  ...timber,
  dark,
  light,
  ring,
  figure: 1,
})
/** the Sienna’s and the Cell’s satin-varnished walnut paneling, moldings and beams */
const joineryWalnut: Timber = {
  ...timbers.walnut,
  title: 'Joinery walnut',
  dark: hsl.integer(46, 49, 13),
  light: hsl.integer(52, 54, 28),
  ring: hsl.integer(51, 46, 8),
  rings: 95,
  ringFineness: 0.5,
  meander: 6,
  figure: 0.9,
  variation: 0,
}
/** the darker walnut of the Sienna’s raised wainscot fields */
const fieldWalnut: Timber = {
  ...joineryWalnut,
  dark: hsl.integer(48, 50, 9),
  light: hsl.integer(53, 57, 20),
  ring: hsl.integer(56, 50, 6),
}
/** Flat-sawn boards of knotty timber, whose rings wander widely, every board a tone of its own; `knots` from none at 0 to many at 1. */
export const boardTimber = (title: string, [dark, light]: readonly [number, number], ring: number, knots: number): Timber => ({
  title,
  dark,
  light,
  ring,
  rings: 80,
  ringFineness: 0.7,
  meander: 9,
  figure: 0.6,
  pores: 0.5,
  knots,
  variation: 0.2,
})

/** Every wood of the gallery, a finish of one of the shared timbers. */
export const woodFinishes = {
  /** the Banquet’s long farmhouse table: knotty pitch pine lacquered as dark as the wainscot’s walnut fields, its grain drawn smaller */
  banquetTable: {
    title: 'Lacquered pitch pine',
    timber: {
      ...turned(timbers.pitchPine, [fieldWalnut.dark, fieldWalnut.light], fieldWalnut.ring),
      knots: 0.3,
    },
    roughness: 0.4,
    relief: 3,
    scale: 0.6,
  },
  /** the hatchet’s ash haft, worn dark by hands, its rings dense, fine and wavy, drawn small for the slim haft */
  hatchetHaft: {
    title: 'Ash haft',
    timber: {
      ...turned(timbers.ash, [timbers.ash.dark, hsl.integer(58, 34, 34)], timbers.ash.ring),
      rings: 200,
      ringFineness: 1,
      meander: 15,
      pores: 1,
    },
    roughness: 0.55,
    relief: 3,
    scale: 0.4,
  },
  /** the painting set’s walnut box, its grain wild and drawn small for the little box */
  paintingBox: {
    title: 'Painting box walnut',
    timber: {
      ...timbers.walnut,
      dark: hsl.integer(48, 54, 18),
      light: hsl.integer(55, 50, 47),
      ring: hsl.integer(58, 54, 33),
      rings: 170,
      meander: 16,
      pores: 0.8,
      figure: 0.5,
    },
    roughness: 0.45,
    relief: 3,
    scale: 0.2,
  },
  /** the painter’s palette of beech, steamed to a honey tone */
  palette: {
    title: 'Palette beech',
    timber: {
      ...turned(timbers.beech, [hsl.integer(71, 59, 55), hsl.integer(73, 53, 64)], hsl.integer(67, 46, 57)),
      rings: 100,
      rays: 0.25,
    },
    roughness: 0.55,
    relief: 3,
  },
  /** the palette knife’s cherry handle, figured, its fine rings drawn small for the little handle */
  knifeHandle: {
    title: 'Knife handle cherry',
    timber: {
      ...turned(timbers.cherry, [hsl.integer(49, 67, 40), hsl.integer(50, 78, 65)], hsl.integer(40, 46, 18)),
      rings: 275,
      pores: 0.5,
      rays: 0.5,
      burl: 0.6,
    },
    roughness: 0.4,
    relief: 3,
    scale: 0.4,
  },
  /** the Corridor hall’s oak frames, rafters, purlins and rails */
  hallOak: {
    title: 'Hall oak',
    timber: turned(timbers.oak, [hsl.integer(53, 48, 27), hsl.integer(59, 52, 43)], hsl.integer(49, 44, 15)),
    roughness: 0.6,
    reflections: 0.3,
    relief: 3,
  },
  /** the main entrance’s satin-oiled black walnut, a few knots in it */
  entranceWalnut: {
    title: 'Entrance walnut',
    timber: {
      ...turned(timbers.walnut, [hsl.integer(49, 40, 13), hsl.integer(52, 46, 25)], hsl.integer(47, 38, 8)),
      knots: 0.2,
    },
    roughness: 0.4,
    relief: 3,
  },
  joinery: {
    timber: joineryWalnut,
    roughness: 0.45,
    reflections: 0.7,
  },
  /** the joinery’s timber left oiled, unvarnished, like the Sienna’s joists */
  oiledJoinery: {
    title: 'Oiled joinery walnut',
    timber: joineryWalnut,
    roughness: 0.65,
    reflections: 0.7,
  },
  /** The Sienna’s walnut cut fine for the stiles, rails and moldings. */
  wainscotFrame: {
    title: 'Wainscot walnut',
    timber: joineryWalnut,
    roughness: 0.45,
    reflections: 0.7,
    scale: 0.4,
  },
  /** the darker bookmatched fields of the Sienna’s wainscot */
  wainscotFields: {
    title: 'Wainscot fields',
    timber: {
      ...fieldWalnut,
      meander: 10,
    },
    roughness: 0.45,
    reflections: 0.7,
    scale: 0.4,
  },
  /** the Lodge’s dark, oil-stained, hand-hewn timber of its beams, mantel and furniture */
  lodgeTimber: {
    title: 'Hewn lodge oak',
    timber: {
      ...timbers.oak,
      dark: hsl.integer(52, 47, 14),
      light: hsl.integer(57, 53, 28),
      ring: hsl.integer(52, 44, 9),
      ringFineness: 0.5,
      meander: 7,
      rays: 0,
    },
    roughness: 0.6,
    reflections: 0.3,
  },
  /** the Lobby benches’ oiled yew, full of knots, its grain drawn a little smaller */
  lobbyBenches: {
    title: 'Oiled knotty yew',
    timber: {
      ...timbers.yew,
      knots: 1,
    },
    roughness: 0.35,
    gloss: 0.2,
    glossRoughness: 0.35,
    reflections: 0.4,
    scale: 0.7,
  },
  /** the Corridor’s and the Lodge’s vertical cedar boards */
  cedar: {
    title: 'Cedar boards',
    timber: {
      ...timbers.cedar,
      variation: 0.2,
      knots: 0.4,
    },
    roughness: 0.8,
    reflections: 0.3,
  },
} as const satisfies Record<string, WoodFinish>

/** Long, warm oak boards under a satin varnish, for the Sienna. */
export const siennaFloorboards: Boards = {
  layout: {
    axis: 'x',
    width: 0.19,
    length: [1.5, 2.8],
    bevel: 0.003,
    seam: 0.0016,
    seed: 23,
    seamColor: hsl.integer(54, 40, 7),
  },
  timber: {
    ...boardTimber('Sienna oak boards', [hsl.integer(49, 60, 15), hsl.integer(56, 58, 29)], hsl.integer(47, 54, 11), 0.6),
    rings: 150,
    meander: 3,
  },
}
/** Builds the joinery’s walnut, or another `finish`, its grain along the mesh’s `axis`, see `axisGrain`. */
export function createJoinery(axis: 'x' | 'z', finish: WoodFinish = woodFinishes.joinery) {
  return new WoodMaterial(finish, {grain: axis})
}

/** Builds boards of `boards`, finished as `finish`, see `WoodMaterialOptions.boards`. */
export function createBoards({layout, timber}: Boards, finish: Omit<WoodFinish, 'timber'>, options: Omit<WoodMaterialOptions, 'boards'> = {}) {
  return new WoodMaterial({
    ...finish,
    timber,
  }, {
    ...options,
    boards: layout,
  })
}
