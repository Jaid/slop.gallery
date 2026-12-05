import type {Artwork} from '#src/lib/gallery/types.ts'

import {timingFromCharacters} from 'use-narrator/core'

import transcriptFor from '#src/lib/audio/transcript.ts'

/** a default work as the `meta.ts` in its folder tells it, the folder’s name being its id */
export type ArtworkMeta = Omit<Artwork, 'id' | 'narration'> & {
  /** its recording of its title and description, `narration.opus` beside it */
  narration?: {
    audio: string
    /** when the recording speaks each character of what it reads, from `narration.json` beside it, which `scripts/alignNarrations.ts` measures: a start and end in seconds, or null for one it doesn’t speak, like a space */
    characters?: ReadonlyArray<ReadonlyArray<number> | null>
  }
}

/** A collection of default works, each in a folder of its own under its `artworks`, holding its `image.jxl` and `meta.ts`. Every world hangs the works of the portfolios it picks. */
export default class Portfolio {
  /** its works in the order they take slots of their ratio, their narrations timed by the characters of what they read */
  readonly artworks: ReadonlyArray<Artwork>

  /** @param works what the `meta.ts` of each work tells, by its id */
  constructor(works: Record<string, ArtworkMeta>) {
    this.artworks = Object.entries(works).map(([id, {narration, ...meta}]) => {
      if (!narration) {
        return {
          id,
          ...meta,
        }
      }
      const {audio, characters} = narration
      return {
        id,
        ...meta,
        narration: characters ? {
          audio,
          timing: timingFromCharacters(transcriptFor(meta), characters as ReadonlyArray<readonly [number, number] | null>),
        } : {audio},
      }
    })
  }
}
