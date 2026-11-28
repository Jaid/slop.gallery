import clsx from 'clsx'

import css from './style.module.sass'

export const narratorName = 'Sloperator'

/** Who speaks: the narrator’s name, as a line of its own. */
export default function NarratorTag({className}: {className?: string}) {
  return <div className={clsx(css.container, className)} data-testid='narrator-tag'>
    <span className={css.name}>{narratorName}</span>
  </div>
}
