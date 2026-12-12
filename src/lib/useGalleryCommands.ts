import {useEffect} from 'react'

import {galleryEvents, handleGalleryKey, isTextInput, notify, useGallery} from './gallery.ts'
import ImageImporter from './gallery/ImageImporter.ts'

export default function useGalleryCommands() {
  useEffect(() => {
    const importer = new ImageImporter(p => galleryEvents.dispatchEvent(new CustomEvent('imported', {detail: p})))
    useGallery.setState({importFiles: files => importer.import(files)})
    const paste = (event: ClipboardEvent) => {
      if (isTextInput(event.target)) {
        return
      }
      const files = [...event.clipboardData?.files ?? []]
      if (files.length) {
        event.preventDefault()
        void importer.import(files).catch(() => notify('The files could not be imported.'))
      }
    }
    document.addEventListener('paste', paste)
    globalThis.addEventListener('keydown', handleGalleryKey)
    return () => {
      importer.dispose()
      document.removeEventListener('paste', paste)
      globalThis.removeEventListener('keydown', handleGalleryKey)
      useGallery.setState({importFiles: null})
    }
  }, [])
}
