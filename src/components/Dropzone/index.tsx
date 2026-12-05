import type {PropsWithChildren} from 'react'

import Branch from 'branch-component'
import {useEffect, useState, useSyncExternalStore} from 'react'
import {useDropzone} from 'react-dropzone'

import ArtworkDropOverlay from '#component/ArtworkDropOverlay'
import {notify, useGallery} from '#src/lib/gallery.ts'
import {useCollectionArrivals} from '#src/lib/gallery/collectionArrivals.ts'
import {importAccept, maximumImportFiles} from '#src/lib/gallery/imagePolicy.ts'
import worldClock from '#src/lib/worldClock.ts'

import css from './style.module.sass'

export default function Dropzone({children}: PropsWithChildren) {
  // Under the pause menu, a file dragged in goes into the collection.
  const frozen = useSyncExternalStore(worldClock.subscribe, worldClock.getSnapshot)
  /** how many of the files dragged in would be brought in */
  const [count, setCount] = useState(0)
  const {getRootProps, getInputProps, isDragActive, isDragReject, isProcessing} = useDropzone({
    noClick: true,
    noKeyboard: true,
    noPaste: true, // The document handles pastes once, including those outside the dropzone.
    onDragEnter: event => setCount(Math.min([...event.dataTransfer.items].filter(item => item.kind === 'file').length, maximumImportFiles)),
    onDragLeave: () => setCount(0),
    // Before onDropAccepted, so the import takes the room over in the same render.
    onDrop: () => setCount(0),
    onDropAccepted: files => {
      const {importFiles} = useGallery.getState()
      if (importFiles) {
        void importFiles(files).catch(() => notify('The files could not be imported.'))
      }
    },
    maxFiles: maximumImportFiles,
  })
  // The collection makes room for them from the moment they are dragged in until the import takes their places over, also while the dropped files are still being read.
  const dragged = frozen && (isDragActive || isProcessing) ? count : 0
  useEffect(() => useCollectionArrivals.setState({dragged}), [dragged])
  return <div {...getRootProps({className: css.container})}>
    <input {...getInputProps({accept: importAccept})} aria-label='Import artworks' data-artwork-input />
    {children}
    <Branch if={isDragActive}><ArtworkDropOverlay collecting={frozen} rejected={isDragReject} /></Branch>
  </div>
}
