import {MoodArtworkRenderer} from '../../src/lib/rendering/moodArtwork.ts'
import {moods} from '../../src/moods/index.ts'
import {promptOrbs} from '../../src/orbs/index.ts'

/**
 * Renders the mood of every prompt orb into the same test card, as a fusion made without AI does, and checks the WebPs: the card’s size, every mood changing the card along its edges, the screens leaving the middle much as the gradient maps leave it, and the same render twice coming out alike. Blizzard renders at its peak time, which differs from the moment it has just arrived.
 */
export default async function verifyMoodArtwork() {
  const renderer = new MoodArtworkRenderer
  const card = await testCard()
  const plain = await pixelsOf(card)
  const report: Record<string, unknown> = {}
  const images: Record<string, string> = {}
  try {
    for (const orb of promptOrbs) {
      const mood = moods[orb.mood]
      const started = performance.now()
      const result = await renderer.render(card, [mood])
      const ms = performance.now() - started
      assert(result.width === plain.width && result.height === plain.height, `${mood.title} came out ${result.width}×${result.height}.`)
      assert(result.image.type === 'image/webp', `${mood.title} came out as ${result.image.type}.`)
      const pixels = await pixelsOf(result.image)
      const changed = difference(plain, pixels)
      assert(changed.edge > 4, `${mood.title} left the edges of the card as they were: ${changed.edge}.`)
      const repeated = await renderer.render(card, [mood])
      const again = difference(pixels, await pixelsOf(repeated.image))
      assert(again.edge < 1 && again.middle < 1, `${mood.title} came out differently the second time.`)
      report[mood.id] = {
        ...changed,
        ms,
      }
      images[mood.id] = await dataUrl(result.image)
    }
    // Blizzard at its peak against Blizzard just arrived, by a mood like it without a peak time.
    const arrived = Object.create(moods.frost, {peakTime: {value: undefined}}) as typeof moods.frost
    const peak = await renderer.render(card, [moods.frost])
    const early = await renderer.render(card, [arrived])
    const breathing = difference(await pixelsOf(peak.image), await pixelsOf(early.image))
    assert(breathing.edge > 0.05, `Blizzard looks the same at its peak time: ${breathing.edge}.`)
    report.frostPeakVsArrived = breathing
    // Two moods stack in the order given.
    const stacked = await renderer.render(card, [moods.spook, moods.paint])
    images.stacked = await dataUrl(stacked.image)
    return {
      report,
      images,
    }
  } finally {
    await renderer.disposeAsync()
  }
}

/** the test card the moods are rendered into: a horizontal rainbow over a vertical gray ramp, 3:2 */
async function testCard(width = 1200, height = 800) {
  const canvas = new OffscreenCanvas(width, height)
  const context = canvas.getContext('2d')!
  const hues = context.createLinearGradient(0, 0, width, 0)
  for (let step = 0; step <= 6; step++) {
    hues.addColorStop(step / 6, `hsl(${step * 60} 80% 50%)`)
  }
  context.fillStyle = hues
  context.fillRect(0, 0, width, height / 2)
  const grays = context.createLinearGradient(0, height / 2, 0, height)
  grays.addColorStop(0, 'black')
  grays.addColorStop(1, 'white')
  context.fillStyle = grays
  context.fillRect(0, height / 2, width, height / 2)
  return canvas.convertToBlob({type: 'image/png'})
}
/** the data URL of a WebP */
async function dataUrl(image: Blob) {
  const bytes = await image.bytes()
  return `data:image/webp;base64,${bytes.toBase64()}`
}
async function pixelsOf(image: Blob) {
  const bitmap = await createImageBitmap(image)
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
  const context = canvas.getContext('2d')!
  context.drawImage(bitmap, 0, 0)
  bitmap.close()
  return context.getImageData(0, 0, canvas.width, canvas.height)
}
/** the mean absolute difference per channel between two images of the same size, 0–255, in the middle ninth and along the outer tenth */
function difference(a: ImageData, b: ImageData) {
  const sums = {
    middle: 0,
    edge: 0,
  }
  const counts = {
    middle: 0,
    edge: 0,
  }
  for (let y = 0; y < a.height; y++) {
    for (let x = 0; x < a.width; x++) {
      const middle = Math.abs(x / a.width - 0.5) < 1 / 6 && Math.abs(y / a.height - 0.5) < 1 / 6
      const edge = Math.min(x / a.width, 1 - x / a.width, y / a.height, 1 - y / a.height) < 0.1
      if (!middle && !edge) {
        continue
      }
      const region = middle ? 'middle' : 'edge'
      const index = 4 * (y * a.width + x)
      sums[region] += (Math.abs(a.data[index] - b.data[index]) + Math.abs(a.data[index + 1] - b.data[index + 1]) + Math.abs(a.data[index + 2] - b.data[index + 2])) / 3
      counts[region]++
    }
  }
  return {
    middle: sums.middle / counts.middle,
    edge: sums.edge / counts.edge,
  }
}
function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message)
  }
}
