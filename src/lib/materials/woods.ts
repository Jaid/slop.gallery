import type {BoardLayout, ParquetLayout, Timber, WoodFinish, WoodMaterialOptions, WoodPalette} from 'wood-materials'

import hsl from 'okhsl'
import WoodMaterial, {timbers, WoodColor} from 'wood-materials'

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

/** the Sienna’s and the Cell’s satin-varnished walnut paneling, moldings and beams */
const joineryWalnut: Timber = {
  ...timbers.walnut,
  title: 'Joinery walnut',
  color: new WoodColor({
    dark: hsl.integer(46, 49, 13),
    light: hsl.integer(52, 54, 28),
    ring: hsl.integer(51, 46, 8),
    variation: 0,
  }),
  rings: 130,
  meander: 6,
}
/** the darker walnut of the Sienna’s raised wainscot fields */
const fieldWalnut: Timber = {
  ...joineryWalnut,
  color: joineryWalnut.color.with({
    dark: hsl.integer(48, 50, 9),
    light: hsl.integer(53, 57, 20),
    ring: hsl.integer(56, 50, 6),
  }),
}
/** Flat-sawn boards of knotty timber, whose rings wander widely, every board a tone of its own; `knots` from none at 0 to many at 1. */
export const boardTimber = (title: string, palette: WoodPalette, knots: number): Timber => ({
  title,
  color: new WoodColor({
    variation: 0.2,
    ...palette,
  }),
  growth: 'porous',
  rings: 110,
  meander: 9,
  pores: 0.5,
  knots,
})

/** Every wood of the gallery, a finish of one of the shared timbers. */
export const woodFinishes = {
  /** the Banquet’s long farmhouse table: knotty pitch pine lacquered as dark as the wainscot’s walnut fields, its grain drawn smaller */
  banquetTable: {
    title: 'Lacquered pitch pine',
    timber: {
      ...timbers.pitchPine,
      color: fieldWalnut.color.with({variation: 0.1}),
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
      ...timbers.ash,
      color: timbers.ash.color.with({light: hsl.integer(58, 34, 34)}),
      rings: 240,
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
      color: new WoodColor({
        dark: hsl.integer(48, 54, 18),
        light: hsl.integer(55, 50, 47),
        ring: hsl.integer(58, 54, 33),
      }),
      rings: 200,
      meander: 16,
      pores: 0.8,
    },
    roughness: 0.45,
    relief: 3,
    scale: 0.2,
  },
  /** the painter’s palette of beech, steamed to a honey tone */
  palette: {
    title: 'Palette beech',
    timber: {
      ...timbers.beech,
      color: new WoodColor({
        dark: hsl.integer(71, 59, 55),
        light: hsl.integer(73, 53, 64),
        ring: hsl.integer(67, 46, 57),
      }),
      rings: 130,
      rays: 0.25,
    },
    roughness: 0.55,
    relief: 3,
  },
  /** the palette knife’s cherry handle, figured, its fine rings drawn small for the little handle */
  knifeHandle: {
    title: 'Knife handle cherry',
    timber: {
      ...timbers.cherry,
      color: new WoodColor({
        dark: hsl.integer(49, 67, 40),
        light: hsl.integer(50, 78, 65),
        ring: hsl.integer(40, 46, 18),
      }),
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
    timber: {
      ...timbers.oak,
      color: new WoodColor({
        dark: hsl.integer(53, 48, 27),
        light: hsl.integer(59, 52, 43),
        ring: hsl.integer(49, 44, 15),
      }),
    },
    roughness: 0.6,
    relief: 3,
  },
  /** the main entrance’s satin-oiled black walnut, a few knots in it */
  entranceWalnut: {
    title: 'Entrance walnut',
    timber: {
      ...timbers.walnut,
      color: new WoodColor({
        dark: hsl.integer(49, 40, 13),
        light: hsl.integer(52, 46, 25),
        ring: hsl.integer(47, 38, 8),
      }),
      knots: 0.2,
    },
    roughness: 0.4,
    relief: 3,
  },
  joinery: {
    timber: joineryWalnut,
    roughness: 0.45,
  },
  /** the joinery’s timber left oiled, unvarnished, like the Sienna’s joists */
  oiledJoinery: {
    title: 'Oiled joinery walnut',
    timber: joineryWalnut,
    roughness: 0.65,
  },
  /** The Sienna’s walnut cut fine for the stiles, rails and moldings. */
  wainscotFrame: {
    title: 'Wainscot walnut',
    timber: joineryWalnut,
    roughness: 0.45,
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
    scale: 0.4,
  },
  /** the Lodge’s dark, oil-stained, hand-hewn timber of its beams, mantel and furniture */
  lodgeTimber: {
    title: 'Hewn lodge oak',
    timber: {
      ...timbers.oak,
      color: new WoodColor({
        dark: hsl.integer(52, 47, 14),
        light: hsl.integer(57, 53, 28),
        ring: hsl.integer(52, 44, 9),
      }),
      meander: 7,
      rays: 0,
    },
    roughness: 0.6,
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
    scale: 0.7,
  },
  /** the portals, saddles and handrails of the passages round the Corridor’s hall, darker and redder than the cedar behind them, so their arches stand out */
  passageFrames: {
    title: 'Passage oak',
    timber: {
      ...timbers.oak,
      color: new WoodColor({
        dark: hsl.integer(45, 57, 20),
        light: hsl.integer(50, 60, 34),
        ring: hsl.integer(45, 50, 11),
      }),
      rays: 0.3,
    },
    roughness: 0.6,
    relief: 3,
  },
  /** the oiled oak treads and risers of the Corridor’s stairs */
  stairTreads: {
    title: 'Stair oak',
    timber: {
      ...timbers.oak,
      color: new WoodColor({
        dark: hsl.integer(57, 59, 38),
        light: hsl.integer(64, 60, 57),
        ring: hsl.integer(56, 62, 19),
        variation: 0.12,
      }),
      meander: 9,
      rays: 0.3,
      rings: 95,
    },
    roughness: 0.42,
  },
  /** the Corridor’s and the Lodge’s vertical cedar boards */
  cedar: {
    title: 'Cedar boards',
    timber: {
      ...timbers.cedar,
      color: timbers.cedar.color.with({variation: 0.2}),
      knots: 0.4,
    },
    roughness: 0.8,
  },
} as const satisfies Record<string, WoodFinish>

/** Long, warm oak boards under a satin varnish, for the Sienna. */
export const siennaFloorboards: Boards = {
  layout: {
    width: 0.19,
    length: [1.5, 2.8],
    seed: 23,
  },
  timber: {
    ...boardTimber('Sienna oak boards', {
      dark: hsl.integer(49, 60, 15),
      light: hsl.integer(56, 58, 29),
      ring: hsl.integer(47, 54, 11),
    }, 0.6),
    rings: 155,
    meander: 3,
  },
}
/** Builds the joinery’s walnut, or another `finish`, its grain along the mesh’s `axis`, see `axisGrain`. */
export function createJoinery(axis: 'x' | 'z', finish: WoodFinish = woodFinishes.joinery) {
  return new WoodMaterial(finish, {grain: axis})
}

/** Builds boards of `boards`, finished as `finish`, see `WoodMaterialOptions.boards`. */
export function createBoards({layout, timber}: Boards, finish: Omit<WoodFinish, 'timber'>, options: Omit<WoodMaterialOptions, 'boards' | 'graph'> = {}) {
  return new WoodMaterial({
    ...finish,
    timber,
  }, {
    ...options,
    boards: layout,
  })
}
