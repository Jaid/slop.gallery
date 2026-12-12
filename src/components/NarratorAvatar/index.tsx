import clsx from 'clsx'

import avatar from '#src/portfolios/slop_gallery/artworks/sloperator/image.jxl' with {distance: '1', format: 'jxl', maximumLong: '256'}

import css from './style.module.sass'

/** The narrator as the gallery’s own “Son of Man”, a bowler-hatted gentleman with a slop of slime in front of his face. */
export default function NarratorAvatar({className}: {className?: string}) {
  return <img className={clsx(css.container, className)} alt='' data-testid='narrator-avatar' height={68} src={avatar} width={68} />
}
