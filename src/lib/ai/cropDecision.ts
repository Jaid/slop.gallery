/** The center from the top left as fractions of width and height, and the radius as a fraction of half the shorter side. */
export type ArtworkCrop = {
  radius: number
  x: number
  y: number
}

/** The same Decisions request and reading in the gallery and Slop Service. Decisions take no chat routing variant. */
export const cropModel = 'liquid/d1.3-ultra'
/** Don’t keep a finished caption waiting out the text model’s entire timeout for an optional crop. */
export const cropTimeout = 8000

const steps = Array.from({length: 11}, (_, index) => index * 10)
const centers = new Map(steps.flatMap(y => steps.map(x => [`x${x}_y${y}`, [x, y]] as const)))
const sides = new Map(steps.slice(1).map(side => [`s${side}`, [side]] as const))
// The questions are answered independently. The size therefore can’t depend on the chosen center, like a distance to the nearest edge would.
const questions = {
  center: {
    type: 'choice',
    instructions: 'Pick the center of a square avatar crop of the image’s main subject. If the subject has a face, center on the face so that its eyes, nose and mouth are well framed, not on clothing, a hat or the background. Without a face, center on the subject’s most recognizable part.',
    criteria: Object.fromEntries([...centers].map(([key, [x, y]]) => [key, `X = ${x}%, Y = ${y}%`])),
  },
  side: {
    type: 'choice',
    instructions: 'Pick the side length of a square avatar crop of the image’s main subject, as a percentage of the image’s shorter side. The crop should frame the whole head, or the most recognizable part of a subject without one, with a little room around it and not much else.',
    criteria: Object.fromEntries([...sides].map(([key, [side]]) => [key, `Side = ${side}%`])),
  },
}

export type CropDecision = {
  answers?: {
    center?: Choice
    side?: Choice
  }
}

type Choice = {
  choice: string
  probabilities?: Record<string, number>
  type: string
}
/** The two questions of one request to OpenRouter’s `/api/alpha/decisions`, about the same image as the caption. */
export function cropRequest(url: string) {
  return {
    model: cropModel,
    state: ['Coordinates are percentages of image width and height: X increases left to right, Y increases top to bottom.', {
      type: 'image_url',
      image_url: {
        url,
        detail: 'high',
      },
    }],
    questions,
  }
}

/** The side as a share of the shorter side is the radius as a share of half of it. Fit the square at display resolution. */
export function readCrop({answers}: CropDecision): ArtworkCrop {
  const [x, y] = localMean(answers?.center, centers)
  const [radius] = localMean(answers?.side, sides)
  return {
    x,
    y,
    radius,
  }
}

/** Interpolate within one step of the winner only, so a second face across the image can’t pull the crop off the first. Without probabilities take the winner itself. */
function localMean(answer: Choice | undefined, options: ReadonlyMap<string, ReadonlyArray<number>>) {
  const peak = answer?.type === 'choice' && options.get(answer.choice)
  if (!peak) {
    throw new TypeError('The crop model did not pick one of the options.')
  }
  const sum = peak.map(() => 0)
  let mass = 0
  for (const [key, point] of options) {
    const weight = answer.probabilities?.[key]
    if (typeof weight !== 'number' || !(weight > 0 && weight <= 1) || point.some((value, axis) => Math.abs(value - peak[axis]) > 10)) {
      continue
    }
    mass += weight
    for (const [axis, value] of point.entries()) {
      sum[axis] += value * weight
    }
  }
  return peak.map((value, axis) => Math.min(1, (mass ? sum[axis] / mass : value) / 100))
}
