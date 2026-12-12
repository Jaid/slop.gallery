import type {Artwork, ArtworkStory} from '#src/lib/gallery/types.ts'

import {timingFromCharacters} from 'use-narrator/core'

import {readCanvasParameters} from '#src/canvas_materials/lib/shaderParameters.ts'
import transcriptFor from '#src/lib/audio/transcript.ts'

/** a default work as the `meta.ts` in its folder tells it, the folder’s name being its id */
export type ArtworkMeta = Omit<Artwork, 'description' | 'id' | 'narration' | 'portfolioTitle'> & ArtworkStory<{
  /** its recording of its title and description, `narration.opus` beside it */
  audio: string
  /** when the recording speaks each character of what it reads, from `narration.json` beside it, which `scripts/alignNarrations.ts` measures: a start and end in seconds, or null for one it doesn’t speak, like a space */
  characters?: ReadonlyArray<ReadonlyArray<number> | null>
}>

/** The work the `meta.ts` in the folder `id` tells: its narration timed by the characters of what it reads, and the values it sets for shader parameters checked against its canvas material. Throws for values without a canvas material, for one its canvas material has no shader parameter for and for one out of its range. */
function artworkOf(id: string, meta: ArtworkMeta, portfolioTitle: string): Artwork {
  const {canvasParameters, narration, ...details} = meta
  const artwork: Artwork = {
    id,
    portfolioTitle,
    ...details,
  }
  if (canvasParameters) {
    if (!meta.canvasMaterial) {
      throw new TypeError(`The work ${id} sets canvasParameters without a canvasMaterial.`)
    }
    try {
      const parameters = readCanvasParameters(meta.canvasMaterial, canvasParameters)
      if (Object.keys(parameters).length) {
        artwork.canvasParameters = parameters
      }
    } catch (error) {
      throw new TypeError(`The work ${id} sets canvasParameters its canvas material doesn’t take: ${(error as Error).message}`, {cause: error})
    }
  }
  if (narration) {
    const {audio, characters} = narration
    return {
      ...artwork,
      description: meta.description,
      narration: characters ? {
        audio,
        timing: timingFromCharacters(transcriptFor(meta), characters as ReadonlyArray<readonly [number, number] | null>),
      } : {audio},
    }
  }
  return artwork
}

/** A collection of default works, each in a folder of its own under its `artworks`, holding its `image.jxl` and `meta.ts`. Every world hangs the works of the portfolios it picks. */
export default class Portfolio {
  /** its works in the order they take slots of their ratio, their narrations timed by the characters of what they read */
  readonly artworks: ReadonlyArray<Artwork>

  /** @param works what the `meta.ts` of each work tells, by its id */
  constructor(readonly title: string, works: Record<string, ArtworkMeta>) {
    this.artworks = Object.entries(works).map(([id, meta]) => artworkOf(id, meta, title))
  }
}
