import type {ContextMenuItem} from '#component/ContextMenu'
import type {Portrait} from '#src/lib/gallery.ts'
import type {PortraitImageFormat} from '#src/lib/gallery/portraitExport.ts'

import Branch from 'branch-component'
import {upperFirst} from 'es-toolkit'
import {useEffect, useMemo, useState, useSyncExternalStore} from 'react'

import ContextMenu from '#component/ContextMenu'
import PortraitCollectionItem from '#component/PortraitCollectionItem'
import artworkThumbnails from '#src/lib/artworkThumbnails.ts'
import {cameraPose, notify} from '#src/lib/gallery.ts'
import {forgetArrivals, useCollectionArrivals} from '#src/lib/gallery/collectionArrivals.ts'
import {copyPortrait, exportPortrait} from '#src/lib/gallery/portraitExport.ts'
import {portraitPosition} from '#src/lib/gallery/portraitObjects.ts'
import {usePortraitSpectation} from '#src/lib/gallery/portraitSpectation.ts'
import usePortraitsInReach from '#src/lib/gallery/usePortraitsInReach.ts'
import workName from '#src/lib/gallery/workName.ts'
import perceptualDistance from '#src/lib/perceptualDistance.ts'
import subscribeToFrames from '#src/lib/subscribeToFrames.ts'

import css from './style.module.sass'

/** a square of the grid: a work, or the place of one still arriving */
type Cell = {
  key: string
  portrait?: Portrait
}

const readPosition = () => cameraPose.position
/** What the menu and its messages call a work: by its title only once the player has interacted with it, like its tooltip. */
const called = (portrait: Portrait) => (portrait.interacted ? upperFirst(workName(portrait)) : 'The untouched work')
const save = (portrait: Portrait, format: PortraitImageFormat) => {
  void exportPortrait(portrait, format).catch((error: unknown) => {
    console.warn(`${upperFirst(workName(portrait))} could not be exported.`, error)
    notify(`${called(portrait)} could not be exported.`)
  })
}
const copy = (portrait: Portrait) => {
  void copyPortrait(portrait).then(() => notify(`${called(portrait)} was copied to the clipboard.`), (error: unknown) => {
    console.warn(`${upperFirst(workName(portrait))} could not be copied to the clipboard.`, error)
    notify(`${called(portrait)} could not be copied to the clipboard.`)
  })
}
/** what the menu of a work offers: its image, without its frame, as a file or on the clipboard */
const menuItems = (portrait: Portrait): Array<ContextMenuItem> => [
  {
    id: 'export-png',
    icon: 'download',
    label: 'Export as PNG',
    onSelect: () => save(portrait, 'png'),
  },
  {
    id: 'export-webp',
    icon: 'download',
    label: 'Export as WebP',
    onSelect: () => save(portrait, 'webp'),
  },
  {
    id: 'copy',
    icon: 'copy',
    label: 'Copy to clipboard',
    onSelect: () => copy(portrait),
  },
]

/**
 * Every work in the world as a grid of small squares, the default ones and those that arrived since, wherever they hang or lie, but those hanging in rooms out of its reach, see `World.reach`, whose images never load.
 * The works brought in under this pause menu lead it, the latest first, after an empty square for each file still being dragged in or decoded, see `collectionArrivals.ts`; the others follow by how far the player would walk to them.
 * A click on one shows it up close in place of the pause menu’s map and middle, see `PortraitSpectation`, and another click on it puts that view away again.
 * Each has a menu of its own in place of the browser’s context menu, see {@link menuItems}, but a default work the player hasn’t interacted with yet.
 */
export default function PortraitCollection() {
  const portraits = usePortraitsInReach()
  // A teleport can move the player even behind the pause menu. Rank the displayed copy, sampling each work’s body only once.
  const position = useSyncExternalStore(subscribeToFrames, readPosition, readPosition)
  const dragged = useCollectionArrivals(state => state.dragged)
  const places = useCollectionArrivals(state => state.places)
  // The works brought in under this pause menu fall in with the others once it closes.
  useEffect(() => forgetArrivals, [])
  const cells = useMemo(() => {
    const byId = new Map(portraits.map(portrait => [portrait.id, portrait]))
    const leading = new Set(places.map(place => place.id))
    const nearest = portraits.filter(portrait => !leading.has(portrait.id)).map(portrait => ({
      portrait,
      distance: perceptualDistance(position, portraitPosition(portrait)),
    })).toSorted((a, b) => a.distance - b.distance)
    return [
      ...Array.from({length: dragged}, (_, index): Cell => ({key: `dragged-${index}`})),
      ...places.flatMap(({id, key}): Array<Cell> => {
        const portrait = id === undefined ? undefined : byId.get(id)
        // A work that left meanwhile, like one used up by a fusion, leaves no gap.
        return id === undefined || portrait ? [{
          key,
          portrait,
        }] : []
      }),
      ...nearest.map(({portrait}): Cell => ({
        key: portrait.id,
        portrait,
      })),
    ]
  }, [dragged, places, portraits, position])
  const spectatedId = usePortraitSpectation(state => state.id)
  const toggleSpectation = usePortraitSpectation(state => state.toggle)
  const [menu, setMenu] = useState<{
    id: string
    x: number
    y: number
  } | null>(null)
  // Works that left, like one a fusion used up, take their thumbnails with them.
  useEffect(() => artworkThumbnails.retain(portraits.map(portrait => portrait.source)), [portraits])
  const chosen = menu ? portraits.find(portrait => portrait.id === menu.id) : undefined
  return <section className={css.container} aria-label='Portrait collection' data-testid='portrait-collection'>
    <Branch if={cells.length} else={<p className={css.empty}>No works here yet. Drop an image or video anywhere to bring one in.</p>}>
      <ul className={css.grid}>
        {cells.map(({key, portrait}) => <li key={key} className={css.cell}>
          <Branch if={portrait} else={<div className={css.arriving} aria-busy='true' aria-label='Arriving work' data-testid='arriving-work' role='img' />}>
            <PortraitCollectionItem
              menuOpen={portrait === chosen} portrait={portrait!} spectated={portrait?.id === spectatedId} onMenu={(x, y) => setMenu({
                id: portrait!.id,
                x,
                y,
              })} onSpectate={() => toggleSpectation(portrait!.id)}
            />
          </Branch>
        </li>)}
      </ul>
    </Branch>
    <Branch if={chosen}><ContextMenu items={menuItems(chosen!)} label={chosen?.interacted ? `Image of “${chosen.title}”` : 'Image of an untouched work'} x={menu?.x ?? 0} y={menu?.y ?? 0} onClose={() => setMenu(null)} /></Branch>
  </section>
}
