import clsx from 'clsx'

import cutout from '#root/assets/avatar_cutout.jxl' with {distance: '1', format: 'jxl', maximumLong: '512'}

import css from './style.module.sass'

/** The narrator’s “Son of Man” cut out of its sky, down to the shoulders, which the picture cuts off straight across its full width, so the bust can stand on an edge. Its size comes from its height alone. */
export default function NarratorBust({className}: {className?: string}) {
  return <img className={clsx(css.container, className)} alt='' data-testid='narrator-bust' height={1218} src={cutout} width={1254} />
}
