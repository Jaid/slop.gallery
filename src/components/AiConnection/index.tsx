import type useGalleryAI from '#src/lib/useGalleryAI.ts'

import css from './style.module.sass'

/** The menu’s section about the Slop Gallery service the AI comes from: its title and the switch for AI. */
export default function AiConnection({backend, params, setParams}: ReturnType<typeof useGalleryAI>) {
  return <section className={css.container} aria-labelledby='ai-connection-title' data-testid='connection'>
    <header className={css.header}>
      <h2 id='ai-connection-title'>{backend.title}</h2>
      <label className={css.toggle}>Enabled<input checked={params.ai} type='checkbox' onChange={event => setParams({ai: event.target.checked})} /></label>
    </header>
  </section>
}
