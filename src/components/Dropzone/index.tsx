import type {PropsWithChildren} from 'react'

import Branch from 'branch-component'
import {useSyncExternalStore} from 'react'
import {useDropzone} from 'react-dropzone'

import ArtworkDropOverlay from '#component/ArtworkDropOverlay'
import {notify, useGallery} from '#src/lib/gallery.ts'
import {importAccept, maximumImportFiles} from '#src/lib/gallery/imagePolicy.ts'
import worldClock from '#src/lib/worldClock.ts'

import css from './style.module.sass'

export default function Dropzone({children}: PropsWithChildren) {
  // Under the pause menu, a file dragged in goes into the collection.
  const frozen = useSyncExternalStore(worldClock.subscribe, worldClock.getSnapshot)
  const {getRootProps, getInputProps, isDragActive, isDragReject} = useDropzone({
    noClick: true,
    noKeyboard: true,
    noPaste: true, // The document handles pastes once, including those outside the dropzone.
    onDropAccepted: files => {
      const {importFiles} = useGallery.getState()
      if (importFiles) {
        void importFiles(files).catch(() => notify('The files could not be imported.'))
      }
    },
    maxFiles: maximumImportFiles,
  })
  return <div {...getRootProps({className: css.container})}>
    <input {...getInputProps({accept: importAccept})} aria-label='Import artworks' data-artwork-input />
    {children}
    <Branch if={isDragActive}><ArtworkDropOverlay collecting={frozen} rejected={isDragReject} /></Branch>
  </div>
}
