import type useGalleryAI from '#src/lib/useGalleryAI.ts'
import type {PauseMenuStage} from 'use-pause-menu'

import Branch from 'branch-component'
import clsx from 'clsx'
import {useEffect, useRef} from 'react'
import usePauseMenu from 'use-pause-menu'
import {useShallow} from 'zustand/react/shallow'

import AiConnection from '#component/AiConnection'
import Icon from '#component/Icon'
import MenuNarration from '#component/MenuNarration'
import MenuOptions from '#component/MenuOptions'
import Minimap from '#component/Minimap'
import PortraitCollection from '#component/PortraitCollection'
import PortraitSpectation from '#component/PortraitSpectation'
import icon from '#root/assets/icon.svg'
import {enterGallery, useGallery} from '#src/lib/gallery.ts'
import {useIntro} from '#src/lib/gallery/intro.ts'
import {usePortraitSpectation} from '#src/lib/gallery/portraitSpectation.ts'
import {rerollSeed} from '#src/lib/gameSeed.ts'
import pauseMenu from '#src/lib/pauseMenu.ts'
import {isHeavy} from '#src/lib/rendering/graphicsMode.ts'
import world from '#src/worlds/current.ts'

import css from './style.module.sass'

export default function Menu(settings: ReturnType<typeof useGalleryAI>) {
  const s = useGallery(useShallow(({ready, room}) => ({
    ready,
    room,
  })))
  const {stage} = usePauseMenu(pauseMenu)
  const room = world.roomById(s.room) ?? world.room(world.defaultRoom)
  const paused = stage === 'pause'
  const tagline = paused ? world.roomTagline(room) : world.tagline
  const spectatedId = usePortraitSpectation(state => state.id)
  // A work that left the world meanwhile, like one a fusion used up, gives the map back.
  const spectated = useGallery(({portraits}) => (paused ? portraits.find(portrait => portrait.id === spectatedId) : undefined))
  const heading = useRef<HTMLHeadingElement>(null)
  // Until the player first enters, the menu leaves the intro in full view: the title above it, the buttons below.
  const intro = useIntro(state => state.orbit !== null) && (stage === 'first' || stage === 'return')
  // The pause menu can also replace the first menu in place, without this menu remounting, so its heading takes the focus whenever it becomes the pause menu.
  useEffect(() => {
    heading.current?.focus({preventScroll: true})
  }, [paused])
  if (intro) {
    return <section className={clsx(css.container, css.intro, isHeavy && css.heavy)} aria-labelledby='menu-title' data-stage={stage} data-testid='menu-overlay'>
      <header className={css.header}>
        <img className={css.logo} alt='' height={128} src={icon} width={128} />
        <h1 id='menu-title' tabIndex={-1} ref={heading}>{world.title}</h1>
      </header>
      <div className={css.actions}>
        <div className={css.play}>
          <button id='enter-gallery' className={css.enter} disabled={!s.ready} type='button' onClick={enterGallery}>{s.ready ? 'Play' : enterButtonLabel(false, stage)}</button>
          <Branch if={stage === 'return'}><button className={css.newGame} disabled={!s.ready} type='button' onClick={rerollSeed}>Reroll seed</button></Branch>
        </div>
        <MenuOptions className={css.options} />
      </div>
    </section>
  }
  return <section className={css.container} aria-labelledby='menu-title' data-stage={stage} data-testid='menu-overlay'>
    <div className={css.layout}>
      {/* The pause menu’s sides: the map of the floor the player is on, and every work in the world. A work clicked there shows up close in place of the map and the middle. */}
      <Branch
        if={spectated} else={<>
          <Branch if={paused} then={Minimap} />
          <div className={css.content}>
            <h1 id='menu-title' tabIndex={-1} ref={heading}><Branch if={paused} then={room.title} else={world.title} /></h1>
            <Branch not={stage === 'unfocus'}><p className={css.tagline}>{tagline}</p></Branch>
            <button id='enter-gallery' className={css.enter} disabled={!s.ready} type='button' onClick={stage === 'reset' ? rerollSeed : enterGallery}>{enterButtonLabel(s.ready, stage)}<Icon name='arrow' size={18} /></button>
            {/* Beside Continue, and beside Resume in the Escape key’s pause menu, which `?paused` opens the page under in place of the menu with Continue. */}
            <Branch if={stage === 'return' || paused}><button className={css.newGame} disabled={!s.ready} type='button' onClick={rerollSeed}>Reroll seed</button></Branch>
            <Branch not={stage === 'unfocus'}>
              <MenuOptions />
              <Branch if={settings.available}><AiConnection {...settings} /></Branch>
              <MenuNarration />
            </Branch>
          </div>
        </>}
      ><PortraitSpectation className={css.spectation} portrait={spectated!} /></Branch>
      <Branch if={paused} then={PortraitCollection} />
    </div>
  </section>
}

function enterButtonLabel(ready: boolean, stage: PauseMenuStage) {
  if (!ready) {
    return `Opening ${world.title}…`
  }
  if (stage === 'reset') {
    return 'Reroll seed'
  }
  if (stage === 'first') {
    return world.enterLabel
  }
  if (stage === 'return') {
    return 'Continue'
  }
  return 'Resume'
}
