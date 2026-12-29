import type {FloorOrigin} from './floors/layout.ts'
import type {Parquet} from './woods.ts'

import hsl from 'okhsl'
import {timbers, WoodColor} from 'wood-materials'

const joint = {
  bevel: 0.0022,
  seam: 0.0008,
}

/** Every parquet of the gallery and the Studio, laid from the world’s origin, see {@link laidFrom}. */
export const parquets = {
  /** smoked oak blocks mitered into continuous chevrons */
  smokedChevron: {
    layout: {
      ...joint,
      pattern: 'chevron',
      length: 0.65,
      width: 0.092,
      seed: 5,
    },
    timber: {
      ...timbers.oak,
      title: 'Smoked oak',
      color: new WoodColor({
        dark: hsl.integer(52, 45, 38),
        light: hsl.integer(65, 47, 58),
        ring: hsl.integer(49, 42, 27),
        variation: 0.24,
      }),
      ringFineness: 0.5,
      meander: 3,
      knots: 0.2,
    },
  },
  /** the Vesper’s walnut fingers in a tight herringbone */
  walnutHerringbone: {
    layout: {
      ...joint,
      pattern: 'herringbone',
      angle: Math.PI / 4,
      length: 0.42,
      width: 0.07,
      seed: 11,
    },
    timber: {
      ...timbers.walnut,
      color: new WoodColor({
        dark: hsl.integer(57, 42, 24),
        light: hsl.integer(61, 47, 41),
        ring: hsl.integer(53, 40, 13),
        variation: 0.22,
      }),
      ringFineness: 0.5,
      meander: 3,
    },
  },
  /** honey oak strips woven into squares, quartersawn so they show their rays */
  oakBasketweave: {
    layout: {
      ...joint,
      pattern: 'basketweave',
      length: 0.3,
      width: 0.06,
      sawn: 'quarter',
      seed: 17,
    },
    timber: {
      ...timbers.oak,
      color: timbers.oak.color.with({
        ring: hsl.integer(65, 52, 40),
        variation: 0.16,
      }),
      meander: 3,
      rays: 1,
    },
  },
  /** the Forge’s oiled pine blocks, stood on end like a machine shop’s: quieter and kinder to a dropped tool than stone */
  workshopBlocks: {
    layout: {
      pattern: 'blocks',
      sawn: 'end',
      length: 0.23,
      width: 0.14,
      bevel: 0.004,
      seam: 0.0016,
      seed: 3,
    },
    timber: {
      ...timbers.pitchPine,
      title: 'Oiled block pine',
      color: new WoodColor({
        light: hsl.integer(68, 48, 65),
        dark: hsl.integer(58, 40, 49),
        ring: hsl.integer(57, 40, 35),
        variation: 0.24,
      }),
      rings: 130,
      ringFineness: 0.4,
      meander: 3,
      pores: 0.5,
      rays: 0.3,
    },
  },
} as const satisfies Record<string, Parquet>

/** The parquet with its pattern starting at the origin, like the middle of its floor. */
export const laidFrom = (origin: FloorOrigin, {layout, timber}: Parquet): Parquet => ({
  layout: {
    ...layout,
    origin,
  },
  timber,
})
