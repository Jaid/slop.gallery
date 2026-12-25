import {clamp} from 'math'

/** a work’s region of interest, as the AI service tells it with a caption: the center from the top left as fractions of width and height, and the radius as a fraction of half the shorter side */
export type ArtworkCrop = {
  radius: number
  x: number
  y: number
}

const isFraction = (value: number) => Number.isFinite(value) && value >= 0 && value <= 1

/** A bad or missing crop leaves the rest of the caption alone. */
export function isArtworkCrop(value: unknown): value is ArtworkCrop {
  const crop = value as ArtworkCrop | null
  return Boolean(crop && isFraction(crop.x) && isFraction(crop.y) && isFraction(crop.radius) && crop.radius > 0)
}

/** The avatar’s square in the decoded image’s pixels. Shift it in at an edge rather than shrinking it. Without a decision take the whole middle square. */
export function cropSquare({width, height}: {
  height: number
  width: number
}, crop?: ArtworkCrop) {
  const side = Math.max(1, (crop?.radius ?? 1) * Math.min(width, height))
  const left = clamp((crop?.x ?? 0.5) * width - side / 2, 0, width - side)
  const top = clamp((crop?.y ?? 0.5) * height - side / 2, 0, height - side)
  return {
    left,
    top,
    side,
  }
}
