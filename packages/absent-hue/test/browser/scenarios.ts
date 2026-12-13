import HueCounter, {huesOf} from '../../src/main.ts'

type Rgb = readonly [number, number, number]

/** A canvas `width` × `height` in the color `paint` gives each column. */
const canvasOf = (width: number, height: number, paint: (x: number) => Rgb) => {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d', {willReadFrequently: true})!
  for (let x = 0; x < width; x++) {
    const [red, green, blue] = paint(x)
    context.fillStyle = `rgb(${red} ${green} ${blue})`
    context.fillRect(x, 0, 1, height)
  }
  return canvas
}
const pixelsOf = (canvas: HTMLCanvasElement) => canvas.getContext('2d', {willReadFrequently: true})!.getImageData(0, 0, canvas.width, canvas.height)
const blue = [30, 80, 255] as const
const orange = [255, 140, 0] as const
/** What a promise came to: its value, or the name of the error it rejected with. */
const settled = <T>(promise: Promise<T>) => promise.then(value => ({value}), (error: unknown) => ({error: Error.isError(error) ? error.name : String(error)}))

/** A small canvas, counted as it is, a large one, scaled by the browser first, and its PNG, decoded and scaled in the worker, all against the same pixels counted on the page. */
export async function pictures() {
  const counter = new HueCounter
  try {
    const small = canvasOf(40, 24, x => (x < 28 ? blue : orange))
    const large = canvasOf(1000, 600, x => (x < 700 ? blue : orange))
    const png = await new Promise<Blob>((resolve, reject) => {
      large.toBlob(blob => (blob ? resolve(blob) : reject(new Error('no PNG'))), 'image/png')
    })
    return {
      small: await counter.count(small),
      smallOnPage: huesOf(pixelsOf(small)),
      large: await counter.count(large),
      png: await counter.count(png),
      bitmap: await counter.count(await createImageBitmap(small)),
      imageData: await counter.count(pixelsOf(small)),
      gray: await counter.count(canvasOf(30, 30, x => [x * 8, x * 8, x * 8])) ?? null,
      options: await counter.count(canvasOf(30, 30, x => [120 + x, 108 + x, 96 + x]), {options: {grayChroma: 0}}) ?? null,
    }
  } finally {
    counter.dispose()
  }
}
/** Counting broken off before and while the picture is copied, and after the counter was disposed. */
export async function aborted() {
  const counter = new HueCounter
  const canvas = canvasOf(40, 24, () => orange)
  const before = settled(counter.count(canvas, {signal: AbortSignal.abort()}))
  const controller = new AbortController
  const during = settled(counter.count(canvas, {signal: controller.signal}))
  controller.abort()
  const counted = settled(counter.count(canvas))
  const results = {
    before: await before,
    during: await during,
    counted: await counted,
  }
  counter.dispose()
  return {
    ...results,
    disposed: await settled(counter.count(canvas)),
  }
}
