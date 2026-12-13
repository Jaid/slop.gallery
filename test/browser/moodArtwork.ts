import type {Mood} from '../../src/moods/index.ts'
import type {NodeFrame} from 'three/webgpu'

import {WebgpuRenderer} from 'three-fiber-game'
import {Fn, screenUV, texture} from 'three/tsl'
import {CanvasTexture, NoColorSpace, NodeMaterial, QuadMesh, RenderTarget, UnsignedByteType} from 'three/webgpu'

import {MoodArtworkRenderer} from '../../src/lib/rendering/moodArtwork.ts'
import {gradeMood, paintMoodGrades} from '../../src/lib/rendering/moodGrade.ts'
import {drawMoodScreens, showMoodScreens} from '../../src/lib/rendering/moodScreens.ts'
import {moods, moodScreens} from '../../src/moods/index.ts'
import {promptOrbs} from '../../src/orbs/index.ts'

type Internals = WebgpuRenderer & {
  _animation: {stop: () => void}
  _nodes: {nodeFrame: NodeFrame}
}

const width = 1200
const height = 800
/** the hole cut out of the test card, which has to stay transparent */
const hole = {
  x: 40,
  y: 30,
  width: 60,
  height: 40,
}
/**
 * Renders the mood of every prompt orb into the same test card with the production `MoodArtworkRenderer`, as a fusion made without AI does, and checks the WebPs: the card’s size and its transparent hole, every mood changing the card along its edges, the screens alone leaving its middle as it was, the same render twice and the card as a canvas or as a PNG coming out alike, and Blizzard at its peak time differing from Blizzard just arrived.
 * Every render is compared with the world’s own path over the same card, its gradient maps and its screens fed by their live uniforms at the mood’s peak time, encoded alike, also for two moods stacked, whose gradient maps go before either screen; baking must leave that path’s frame as it was. Run it standalone, so the live uniforms are the fixture’s own.
 */
export default async function verifyMoodArtwork() {
  const renderer = new CheckedArtworkRenderer
  const live = new LiveMoods
  const canvas = testCard()
  const card = await canvas.convertToBlob({type: 'image/png'})
  const plain = await pixelsOf(card)
  const report: Record<string, unknown> = {}
  const images: Record<string, string> = {}
  try {
    await renderer.requireAsyncPipelines()
    await live.init(canvas)
    const cases: Array<ReadonlyArray<Mood>> = [...promptOrbs.map(orb => [moods[orb.mood]]), [moods.paint, moods.horror], [moods.horror, moods.frost]]
    for (const stack of cases) {
      const label = stack.map(mood => mood.id).join(' + ')
      const started = performance.now()
      const result = await renderer.render(card, stack)
      const ms = performance.now() - started
      assert(result.width === width && result.height === height, `${label} came out ${result.width}×${result.height}.`)
      assert(result.image.type === 'image/webp', `${label} came out as ${result.image.type}.`)
      const pixels = await pixelsOf(result.image)
      assert(holeAlpha(pixels) === 0, `${label} filled the card’s transparent hole or flipped the card.`)
      const changed = difference(plain, pixels)
      assert(changed.edge > 4, `${label} left the edges of the card as they were: ${changed.edge}.`)
      if (stack.every(mood => !mood.grade)) {
        assert(changed.middle < 2, `${label} has no gradient map but changed the middle of the card: ${changed.middle}.`)
      }
      const repeated = await renderer.render(card, stack)
      const again = difference(pixels, await pixelsOf(repeated.image))
      assert(again.edge === 0 && again.middle === 0, `${label} came out differently the second time.`)
      const drawn = await renderer.render(canvas, stack)
      const fromCanvas = difference(pixels, await pixelsOf(drawn.image))
      assert(fromCanvas.edge === 0 && fromCanvas.middle === 0, `${label} came out differently from the card as a canvas.`)
      // The world draws every screen on one clock, so the stacks here hold one peak time at most.
      const seconds = Math.max(0, ...stack.map(mood => (mood.screen ? mood.peakTime ?? 0 : 0))) / 1000
      const expected = await pixelsOf(await live.render(stack, seconds))
      const fromLive = difference(expected, pixels)
      assert(fromLive.edge < 0.5 && fromLive.middle < 0.5, `${label} differs from the world’s path: ${fromLive.edge} along the edges, ${fromLive.middle} in the middle.`)
      report[label] = {
        ...changed,
        fromLive,
        ms,
      }
      images[label] = await dataUrl(result.image)
    }
    // Baking never touches the world’s uniforms or clock.
    const before = await live.render([moods.spook, moods.paint], 91)
    await renderer.render(card, [moods.frost, moods.christmas])
    const after = await live.render([moods.spook, moods.paint], 91)
    const untouched = difference(await pixelsOf(before), await pixelsOf(after))
    assert(untouched.edge === 0 && untouched.middle === 0, 'Baking changed the world’s frame.')
    // Blizzard at its peak against Blizzard just arrived, by a mood like it without a peak time.
    const arrived = Object.create(moods.frost, {peakTime: {value: undefined}}) as typeof moods.frost
    const peak = await renderer.render(card, [moods.frost])
    const early = await renderer.render(card, [arrived])
    const breathing = difference(await pixelsOf(peak.image), await pixelsOf(early.image))
    assert(breathing.edge > 0.05, `Blizzard looks the same at its peak time: ${breathing.edge}.`)
    report.frostPeakVsArrived = breathing
    // A minimum short edge enlarges a smaller source, even past the usual longest edge, but never past the largest edge a work may have, and leaves a larger one shrunk as usual.
    const enlargements: Array<[[number, number], [number, number]]> = [[[36, 64], [1024, 1820]], [[width, height], [1536, 1024]], [[4800, 800], [4096, 683]], [[3000, 2000], [2048, 1365]]]
    for (const [[sourceWidth, sourceHeight], [expectedWidth, expectedHeight]] of enlargements) {
      const source = new OffscreenCanvas(sourceWidth, sourceHeight)
      source.getContext('2d')!.drawImage(canvas, 0, 0, sourceWidth, sourceHeight)
      const enlarged = await renderer.render(source, [moods.frost], {minimumShortEdge: 1024})
      assert(enlarged.width === expectedWidth && enlarged.height === expectedHeight, `A ${sourceWidth}×${sourceHeight} source with a minimum short edge of 1024 came out ${enlarged.width}×${enlarged.height}.`)
    }
    return {
      report,
      images,
    }
  } finally {
    await renderer.disposeAsync()
    await live.dispose()
  }
}

/** the test card the moods are rendered into: a horizontal rainbow over a vertical gray ramp, 3:2, with a transparent hole near its top left corner */
function testCard() {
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
  context.clearRect(hole.x, hole.y, hole.width, hole.height)
  return canvas
}
/** the data URL of a WebP */
async function dataUrl(image: Blob) {
  const bytes = await image.bytes()
  return `data:image/webp;base64,${bytes.toBase64()}`
}
async function pixelsOf(image: Blob) {
  const bitmap = await createImageBitmap(image, {premultiplyAlpha: 'none'})
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
  const context = canvas.getContext('2d')!
  context.drawImage(bitmap, 0, 0)
  bitmap.close()
  return context.getImageData(0, 0, canvas.width, canvas.height)
}
/** the highest alpha within the middle of the card’s hole */
function holeAlpha(image: ImageData) {
  let highest = 0
  for (let y = hole.y + 4; y < hole.y + hole.height - 4; y++) {
    for (let x = hole.x + 4; x < hole.x + hole.width - 4; x++) {
      highest = Math.max(highest, image.data[4 * (y * image.width + x) + 3])
    }
  }
  return highest
}
/** the mean absolute difference per color channel between two images of the same size, 0–255, in the middle ninth and along the outer tenth, where both are opaque */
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
      const index = 4 * (y * a.width + x)
      if (!middle && !edge || a.data[index + 3] < 255 || b.data[index + 3] < 255) {
        continue
      }
      const region = middle ? 'middle' : 'edge'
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
/** A cold synchronous pipeline can stall the entire gallery for seconds. Check the artwork device alone, regardless of the driver’s cache. */
class CheckedArtworkRenderer extends MoodArtworkRenderer {
  async requireAsyncPipelines() {
    await this.init()
    this.device.createRenderPipeline = descriptor => {
      throw new Error(`The artwork renderer compiled ${descriptor.label} synchronously.`)
    }
  }
}
/** The world’s path of the moods over a picture, as `GalleryRenderPipeline` draws them over its finished frame: every gradient map and then every screen, fed by their uniforms, on a renderer whose clock the fixture sets. */
class LiveMoods {
  private image?: CanvasTexture<OffscreenCanvas>
  private readonly material = new NodeMaterial
  private readonly quad = new QuadMesh(this.material)
  private readonly renderer = new WebgpuRenderer({antialias: false})
  private readonly target = new RenderTarget(width, height, {
    type: UnsignedByteType,
    depthBuffer: false,
  })

  async dispose() {
    showMoodScreens([])
    paintMoodGrades([])
    this.material.dispose()
    this.image?.dispose()
    this.target.dispose()
    await this.renderer.dispose()
  }

  async init(picture: OffscreenCanvas) {
    await this.renderer.init()
    ;(this.renderer as Internals)._animation.stop()
    this.target.texture.colorSpace = NoColorSpace
    const image = new CanvasTexture(picture)
    image.flipY = false
    image.colorSpace = NoColorSpace
    image.generateMipmaps = false
    this.image = image
    this.material.fragmentNode = Fn(() => drawMoodScreens(gradeMood(texture(image, screenUV)), moodScreens))()
    // Compiling moves the shaders’ clock on, which the first frame after it still draws by, so the path compiles and draws once before the frames that are compared.
    this.renderer.setRenderTarget(this.target)
    await this.renderer.compileAsync(this.quad, this.quad.camera)
    this.quad.render(this.renderer)
    this.renderer.setRenderTarget(null)
  }

  /** The picture with `stack` showing in full, its screens arrived at the shaders’ time 0 and drawn at `seconds`, as a WebP encoded like an artwork. */
  async render(stack: ReadonlyArray<Mood>, seconds: number) {
    paintMoodGrades(stack.flatMap(({grade}) => (grade ? {
      grade,
      amount: 1,
    } : [])))
    const screens = stack.flatMap(mood => mood.screen ?? [])
    for (const screen of moodScreens) {
      screen.hide()
    }
    for (const screen of screens) {
      screen.show({
        arrival: 1,
        progress: 1,
        strength: 1,
      })
      screen.staying(0)
    }
    showMoodScreens(screens)
    this.renderer.setRenderTarget(this.target)
    const {nodeFrame} = (this.renderer as Internals)._nodes
    nodeFrame.frameId++
    nodeFrame.time = seconds
    this.quad.render(this.renderer)
    const pixels = await this.renderer.readRenderTargetPixelsAsync(this.target, 0, 0, width, height) as Uint8Array
    this.renderer.setRenderTarget(null)
    const canvas = new OffscreenCanvas(width, height)
    canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(pixels.buffer as ArrayBuffer, pixels.byteOffset, pixels.byteLength), width, height), 0, 0)
    return canvas.convertToBlob({
      type: 'image/webp',
      quality: 0.94,
    })
  }
}
