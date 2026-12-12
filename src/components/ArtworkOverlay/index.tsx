import type {Portrait} from '#src/lib/gallery.ts'

import Branch from 'branch-component'

import PortraitByline from '#component/PortraitByline'
import {isTellable} from '#src/lib/gallery/portraitFlavor.ts'

import css from './style.module.sass'

/** The flavor caption of the work whose placard the player aims at, with its title and byline. Without a caption the placard already says it all. */
export default function ArtworkOverlay({portrait: p}: {portrait: Portrait}) {
  if (!isTellable(p)) {
    return null
  }
  return <section className={css.container} aria-label='Artwork details' data-testid='artwork-overlay'>
    <Branch if={p.title}><h2>{p.title}</h2></Branch>
    <p className={css.description}>{p.description}</p>
    <PortraitByline className={css.byline} portrait={p} />
  </section>
}
