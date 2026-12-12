import type {CanvasMaterialId} from '#src/canvas_materials/lib/canvasMaterialIds.ts'
import type {Artwork, Portrait, PortraitSlot} from './types.ts'

import optis from 'optis'
import readPermalink from 'read-permalink'

import readCanvasMaterialParameters, {forceCanvas} from '#src/canvas_materials/lib/canvasMaterialParameters.ts'
import {pickFrame} from '#src/frames/lib/frameChoice.ts'
import world from '#src/worlds/current.ts'

import {environmentRandom} from '../environmentSeed.ts'
import {maximumPortraits} from './imagePolicy.ts'

const portraitCountSchema = optis({
  normalizations: {
    portraits(value: unknown): number | undefined {
      const text = typeof value === 'number' ? String(value) : value
      if (typeof text === 'string' && /^\d+$/.test(text)) {
        const count = Number(text)
        if (Number.isSafeInteger(count)) {
          return count
        }
      }
    },
  },
})

/** Read `?portraits=N`, the requested number of default works. Without a nonnegative integer, use the world’s usual selection. */
export function readPortraitCount(input: URL | string = typeof location === 'undefined' ? '' : location.href): number | undefined {
  return readPermalink(input, {schema: portraitCountSchema}).portraits
}

const portraitCount = readPortraitCount()
/**
 * The default works hung in the slots, each in a slot of its ratio, the free ones of higher priority first and among equal ones drawn by the environment `seed`. A work takes the size of its slot and its own roll of the slot’s frames, so the same work hangs larger or smaller, and in another frame, from one seed to the next. It is on its own canvas material, or on the one `?canvas_material` puts every work on.
 * Where a ratio has fewer slots than works, the seed also draws which of its works hang; the rest stay in the catalog, like every work of a ratio without a slot.
 * A requested count draws a subset or fills spare matching slots with shuffled copies after every distinct work that fits has hung.
 */
export function hangDefaultWorks(slots: ReadonlyArray<PortraitSlot>, artworks: ReadonlyArray<Artwork>, seed: number, count?: number): Array<Portrait> {
  const random = environmentRandom(seed)
  const {canvas_material: forcedCanvasMaterial} = readCanvasMaterialParameters()
  // Every slot and every work rolls its own place in line, so adding one leaves the order of the others alone.
  const slotOrder = new Map(slots.map(slot => [slot, random.makeChild(['portrait-slot', slot.id]).roll()]))
  const workOrder = new Map(artworks.map(artwork => [artwork, random.makeChild(['default-work', artwork.id]).roll()]))
  const free = slots.toSorted((a, b) => b.priority - a.priority || slotOrder.get(a)! - slotOrder.get(b)!)
  const capacity = Map.groupBy(free, slot => slot.ratio)
  const worksByRatio = Map.groupBy(artworks, artwork => artwork.ratio)
  // Per ratio, the works the seed draws first, as many as it has slots.
  const drawn = new Set(worksByRatio.entries().flatMap(([ratio, works]) => {
    const slotCount = capacity.get(ratio)?.length ?? 0
    return works.length <= slotCount ? works : works.toSorted((a, b) => workOrder.get(a)! - workOrder.get(b)!).slice(0, slotCount)
  }))
  const originals = artworks.filter(artwork => drawn.has(artwork))
  const target = count === undefined ? originals.length : Math.min(count, maximumPortraits)
  const selected = target < originals.length ? random.makeChild('portrait-count').shuffle(originals, target) : originals
  const portraits = selected.map(artwork => {
    const index = free.findIndex(slot => slot.ratio === artwork.ratio)
    const [slot] = free.splice(index, 1)
    return hangWork(artwork, slot, seed, forcedCanvasMaterial)
  })
  if (target > portraits.length) {
    const spare = free.filter(slot => worksByRatio.has(slot.ratio)).slice(0, target - portraits.length)
    for (const [ratio, matching] of Map.groupBy(spare, slot => slot.ratio)) {
      const copies = random.makeChild(['portrait-copies', ratio]).shuffle(worksByRatio.get(ratio)!, matching.length)
      for (const [index, slot] of matching.entries()) {
        portraits.push(hangWork(copies[index], slot, seed, forcedCanvasMaterial, `copy-${slot.id}`))
      }
    }
  }
  return portraits
}

/** The world’s default works for a new game state, or none with `?portraits=0`, hung in its portrait slots, see {@link hangDefaultWorks}. */
export default function defaultPortraits(seed: number): Array<Portrait> {
  if (portraitCount === 0) {
    return []
  }
  return hangDefaultWorks(world.portraitSlots(), world.artworks, seed, portraitCount)
}

function hangWork({canvasMaterial, canvasParameters, ratio: _, ...artwork}: Artwork, slot: PortraitSlot, seed: number, forcedCanvasMaterial: CanvasMaterialId | undefined, id = artwork.id): Portrait {
  return {
    ...artwork,
    ...forceCanvas({
      canvasMaterial,
      canvasParameters,
    }, forcedCanvasMaterial),
    id,
    position: [...slot.position],
    rotation: slot.rotation,
    width: slot.width,
    height: slot.height,
    hung: true,
    wallId: slot.wallId,
    ...slot.labelAbove ? {labelAbove: true} : {},
    ...slot.frame ? {frame: pickFrame(seed, slot.frame, id)} : {},
  }
}
