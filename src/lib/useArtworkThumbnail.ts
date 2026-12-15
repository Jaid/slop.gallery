import type {Portrait} from './gallery/types.ts'

import {useEffect, useState} from 'react'

import artworkThumbnails from './artworkThumbnails.ts'

/** The URL of the small image of an artwork, or undefined while it is still being made or if it can’t be; see `artworkThumbnails`. */
export default function useArtworkThumbnail({source, crop}: Pick<Portrait, 'crop' | 'source'>) {
  const [made, setMade] = useState<{
    source: Blob | string
    url: string
  }>()
  useEffect(() => {
    let active = true
    void artworkThumbnails.get(source, crop).then(url => {
      if (active) {
        setMade({
          source,
          url,
        })
      }
    }).catch((error: unknown) => console.warn('Artwork thumbnail could not be made:', source, error))
    return () => {
      active = false
    }
  }, [source, crop])
  // Keep the already displayed square in place while its replacement is being made, but never across a change of image.
  return artworkThumbnails.peek(source, crop) ?? (made?.source === source ? made.url : undefined)
}
