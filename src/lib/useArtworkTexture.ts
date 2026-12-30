import type {ArtworkTexture} from './loadArtworkTexture.ts'

import hsl from 'okhsl'
import {useEffect, useState} from 'react'

import loadArtworkTexture from './loadArtworkTexture.ts'
import {trackLoadingPromise} from './loadingItems.ts'

type Asset = {
  promise: Promise<ArtworkTexture>
  refs: number
  texture?: ArtworkTexture
}
const assets = new Map<Blob | string, Asset>
let pending = 0
let blobs = 0
export const pendingImages = () => pending
/** what an artwork shows as in place of its image: while it loads and after it failed to */
export const artworkPlaceholders = {
  loading: hsl.integer(86, 24, 86),
  failed: hsl.integer(43, 29, 55),
} as const

export default function useArtworkTexture(source: Blob | string | null | undefined) {
  const [result, setResult] = useState<{
    failed: boolean
    texture: ArtworkTexture | null
  }>({
    texture: null,
    failed: false,
  })
  useEffect(() => {
    if (!source) {
      setResult({
        texture: null,
        failed: false,
      })
      return
    }
    const entry = acquire(source)
    let active = true
    setResult({
      texture: entry.texture ?? null,
      failed: false,
    })
    void entry.promise.then(texture => {
      if (active) {
        setResult({
          texture,
          failed: false,
        })
      }
    }).catch(() => {
      if (active) {
        setResult({
          texture: null,
          failed: true,
        })
      }
    })
    return () => {
      active = false
      release(source, entry)
    }
  }, [source])
  return result
}

/** Loads the artwork’s texture into the cache the artworks share and keeps it there until released, so whatever shows the artwork next finds it decoded; `texture` resolves with it. */
export function holdArtworkTexture(source: Blob | string) {
  const entry = acquire(source)
  let held = true
  return {
    texture: entry.promise,
    release: () => {
      if (held) {
        held = false
        release(source, entry)
      }
    },
  }
}

function acquire(source: Blob | string) {
  let asset = assets.get(source)
  if (!asset) {
    pending++
    const promise = trackLoadingPromise(`artwork:${typeof source === 'string' ? source : (source as Partial<File>).name ?? `blob-${++blobs}`}`, loadArtworkTexture(source).finally(() => {
      pending--
    }))
    asset = {
      refs: 0,
      promise,
    }
    const entry = asset
    void promise.then(texture => {
      entry.texture = texture
    }).catch(error => {
      if (assets.get(source) === entry) {
        assets.delete(source)
      }
      console.warn('Artwork texture failed to load:', source, error)
    })
    assets.set(source, asset)
  }
  asset.refs++
  return asset
}
function release(source: Blob | string, entry: Asset) {
  entry.refs--
  queueMicrotask(() => {
    if (entry.refs !== 0) {
      return
    }
    if (assets.get(source) === entry) {
      assets.delete(source)
    }
    void entry.promise.then(texture => texture.dispose()).catch(() => {})
  })
}
