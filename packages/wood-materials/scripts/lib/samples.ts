import type {ParquetLayout, Timber, WoodMaterialOptions} from '../../src/main.ts'

import hsl from 'okhsl'

import {adzeMarks, dryingChecks, layerMarks, sawMarks, timbers, WoodColor} from '../../src/main.ts'

/** a block of wood on a sheet */
export type Sample = {
  brushed?: number
  label: string
  /** what it is made of, where the label doesn’t tell */
  note?: string
  options: WoodMaterialOptions
  roughness?: number
  timber: Timber
}
/** samples of a size, laid out in rows, all in meters */
export type Sheet = {
  columns: number
  /** how far apart the samples lie, from middle to middle */
  pitch: readonly [x: number, y: number]
  samples: ReadonlyArray<Sample>
  size: readonly [width: number, height: number]
}

const joint = {
  bevel: 0.003,
  seam: 0.0012,
}
const boards = {
  ...joint,
  width: 0.13,
  length: [0.7, 1.3],
} as const
const unbroken = [Infinity, Infinity] as const
const parquet = (layout: Omit<ParquetLayout, 'bevel' | 'seam'> & {seam?: number}): WoodMaterialOptions => ({
  parquet: {
    ...joint,
    bevel: 0.002,
    seam: 0.0009,
    ...layout,
  },
})
/** the timber with its rings running straighter, as a small sample shows little of their wandering */
const calm = (timber: Timber, changes: Partial<Timber> = {}): Timber => ({
  ...timber,
  meander: 3,
  ...changes,
})
/** every timber as a wide, flat-sawn board */
const everyTimber: Sheet = {
  columns: 8,
  pitch: [0.46, 0.3],
  size: [0.42, 0.235],
  samples: Object.values(timbers).map((timber, index) => ({
    label: timber.title,
    timber: {
      ...timber,
      meander: Math.min(timber.meander ?? 6, 6),
    },
    options: {
      boards: {
        ...boards,
        length: unbroken,
        width: 0.3,
        seed: index + 1,
      },
    },
  })),
}
/** the ways to lay, saw and work wood */
const layoutsCutsAndMarks: Sheet = {
  columns: 5,
  pitch: [0.98, 0.6],
  size: [0.92, 0.5],
  samples: [
    {
      label: 'Flat-sawn boards',
      note: 'oak',
      timber: calm(timbers.oak, {rays: 0.4}),
      options: {
        boards: {
          ...boards,
          seed: 4,
        },
      },
    },
    {
      label: 'Rift-sawn boards',
      note: 'ash',
      timber: calm(timbers.ash),
      options: {
        boards: {
          ...boards,
          sawn: 'rift',
          seed: 9,
        },
      },
    },
    {
      label: 'Quarter-sawn boards',
      note: 'lacewood',
      timber: calm(timbers.lacewood),
      options: {
        boards: {
          ...boards,
          sawn: 'quarter',
          seed: 2,
        },
      },
    },
    {
      label: 'Herringbone',
      note: 'walnut',
      timber: calm(timbers.walnut, {color: timbers.walnut.color.with({variation: 0.2})}),
      options: parquet({
        pattern: 'herringbone',
        angle: Math.PI / 4,
        width: 0.07,
        length: 0.42,
        seed: 3,
      }),
    },
    {
      label: 'Chevron',
      note: 'chestnut',
      timber: calm(timbers.chestnut, {color: timbers.chestnut.color.with({variation: 0.16})}),
      options: parquet({
        pattern: 'chevron',
        width: 0.07,
        length: 0.4,
        seed: 8,
      }),
    },
    {
      label: 'Basketweave',
      note: 'teak',
      timber: calm(timbers.teak, {color: timbers.teak.color.with({variation: 0.16})}),
      options: parquet({
        pattern: 'basketweave',
        width: 0.06,
        length: 0.24,
        sawn: 'quarter',
        seed: 5,
      }),
    },
    {
      label: 'End-grain blocks',
      note: 'larch',
      timber: calm(timbers.larch, {
        color: timbers.larch.color.with({variation: 0.22}),
        knots: 0,
        rays: 0.3,
        rings: 130,
      }),
      options: parquet({
        pattern: 'blocks',
        sawn: 'end',
        width: 0.11,
        length: 0.17,
        seam: 0.0015,
        seed: 1,
      }),
    },
    {
      label: 'Adzed and dried open',
      note: 'elm',
      roughness: 0.6,
      timber: timbers.elm,
      options: {
        boards: {
          ...boards,
          length: unbroken,
          width: 0.3,
          sawn: false,
          seed: 6,
        },
        marks: layerMarks(adzeMarks(), dryingChecks({chance: 0.7})),
      },
    },
    {
      label: 'Rough-sawn',
      note: 'Douglas fir',
      roughness: 0.75,
      timber: timbers.douglasFir,
      options: {
        boards: {
          ...boards,
          seed: 12,
        },
        marks: sawMarks({depth: 0.0008}),
      },
    },
    {
      label: 'Wire-brushed',
      note: 'smoked oak',
      brushed: 1,
      roughness: 0.6,
      timber: calm(timbers.oak, {
        color: new WoodColor({
          dark: hsl.integer(55, 34, 25),
          light: hsl.integer(62, 30, 43),
          ring: hsl.integer(53, 34, 18),
        }),
        rays: 0,
      }),
      options: {
        boards: {
          ...boards,
          seed: 15,
        },
      },
    },
  ],
}

/** the sheets by the name of the file they are rendered to */
export const sheets: Record<string, Sheet> = {
  every_timber: everyTimber,
  layouts_cuts_and_marks: layoutsCutsAndMarks,
}
