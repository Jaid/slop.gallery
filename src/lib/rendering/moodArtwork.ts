import type Mood from '#src/moods/base/Mood.ts'
import type {SizedImage} from '../gallery/ImageImporter.ts'
import type {Node} from 'three/webgpu'

import {Fn, screenUV, texture, vec4} from 'three/tsl'
import {LinearFilter, NoColorSpace, NodeMaterial, QuadMesh, RenderTarget, Texture, UnsignedByteType} from 'three/webgpu'

import {heldScreenState} from '#src/moods/base/MoodScreen.ts'

import {maximumArtworkEdge} from '../gallery/imagePolicy.ts'
import {gradeNodes, mapGrade} from './moodGrade.ts'
import DetachedRenderer from './studio/base/DetachedRenderer.ts'

/** what moods are rendered into: an encoded image or a picture drawn on a canvas, like a collage, which is then encoded only once */
export type MoodArtworkSource = Blob | OffscreenCanvas
export type MoodArtworkOptions = {
  /** the fewest pixels the shorter edge of the artwork with moods rendered into it has, enlarging a smaller source, even past {@link moodArtworkEdge} but never past {@link maximumArtworkEdge} on its longer edge; by default none */
  minimumShortEdge?: number
}

/** the longest edge of an artwork with moods rendered into it, in pixels, unless its {@link MoodArtworkOptions.minimumShortEdge} takes more */
export const moodArtworkEdge = 2048
/** how long the renderer is kept after its last artwork, in ms, as its GPU device is only needed for the occasional fusion made without AI */
const idleMs = 60_000

/**
 * Lays `moods` over `color`, a color in display space, as the world shows them over its finished frame: every gradient map in their order first, then every screen in their order, each screen drawn as it stands once its mood has arrived in full and held on until its {@link Mood.peakTime}.
 * The tints a mood gives the world’s lights have nothing to light in a picture and are left out.
 */
export function drawMoods(color: Node<'vec3'>, moods: ReadonlyArray<Mood>): Node<'vec3'> {
  let drawn = color
  for (const {grade} of moods) {
    if (grade) {
      drawn = mapGrade(drawn, gradeNodes(grade))
    }
  }
  for (const {peakTime = 0, screen} of moods) {
    if (screen) {
      drawn = screen.draw(drawn, heldScreenState(peakTime / 1000))
    }
  }
  return drawn
}

/**
 * A detached renderer (see {@link DetachedRenderer}) that renders moods into images, as the world shows them over the finished frame, so a fusion made locally without AI shows what its orb’s instructions would have brought about, as far as its mood tells it.
 * The image counts as the frame: its pixels go in as they are, sRGB like the frame after the output transform, the screens place what they draw by its size, and what comes out goes back as it is, without any further transform, its alpha untouched.
 * It has a shader for every combination of moods it renders, built on the first artwork with them, and renders one artwork at a time.
 */
export class MoodArtworkRenderer extends DetachedRenderer {
  private readonly materials = new Map<string, NodeMaterial>
  private readonly quad = new QuadMesh(new NodeMaterial)
  /** the image the shaders sample, swapped for every artwork */
  private readonly source = texture(new Texture)
  private readonly target = new RenderTarget(1, 1, {
    type: UnsignedByteType,
    depthBuffer: false,
  })

  constructor() {
    // compileAsync takes depth from the renderer, the draw from the target. They must agree to reuse the pipeline.
    super({
      antialias: false,
      depth: false,
    })
    this.target.texture.colorSpace = NoColorSpace
  }

  protected override releaseResources() {
    for (const material of this.materials.values()) {
      material.dispose()
    }
    this.target.dispose()
  }

  /** `source` with `moods` rendered into it, see {@link drawMoods}, at most {@link moodArtworkEdge} pixels on its longer edge unless `minimumShortEdge` enlarges it, as a WebP. Rejects when the renderer is disposed or the GPU reported an error. */
  async render(source: MoodArtworkSource, moods: ReadonlyArray<Mood>, options: MoodArtworkOptions = {}): Promise<SizedImage> {
    if (this.disposed) {
      throw new Error('The mood artwork renderer has been disposed.')
    }
    return this.queue(() => this.draw(source, moods, options))
  }

  private async draw(source: MoodArtworkSource, moods: ReadonlyArray<Mood>, {minimumShortEdge = 0}: MoodArtworkOptions): Promise<SizedImage> {
    // Its colors as they are, not multiplied by its alpha, as the shaders draw over them and the image data takes them back.
    const bitmap = await createImageBitmap(source, {premultiplyAlpha: 'none'})
    const longer = Math.max(bitmap.width, bitmap.height)
    const shorter = Math.min(bitmap.width, bitmap.height)
    // Shrunk to fit, unless that leaves its shorter edge under the minimum, which only the largest edge a work may have bounds.
    const scale = Math.min(Math.max(Math.min(1, moodArtworkEdge / longer), minimumShortEdge / shorter), maximumArtworkEdge / longer)
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))
    const image = new Texture(bitmap)
    // The pixels go in as they are, the top row first, like the screen’s, which `screenUV` counts from its top.
    image.flipY = false
    image.colorSpace = NoColorSpace
    image.generateMipmaps = false
    image.minFilter = LinearFilter
    image.magFilter = LinearFilter
    image.needsUpdate = true
    try {
      await this.init()
      this.source.value = image
      this.quad.material = this.material(moods)
      this.target.setSize(width, height)
      this.errors.length = 0
      // The screens read the moods’ held state instead of the shaders’ time and their uniforms, so the renderer’s own clock never shows.
      this.renderer.setRenderTarget(this.target)
      await this.renderer.compileAsync(this.quad, this.quad.camera)
      // QuadMesh.render swaps in a different vertex shader, forcing a second, synchronous compile on the GPU thread.
      this.renderer.render(this.quad, this.quad.camera)
      const pixels = await this.renderer.readRenderTargetPixelsAsync(this.target, 0, 0, width, height) as Uint8Array
      await this.device.queue.onSubmittedWorkDone()
      if (this.errors.length) {
        throw new Error(`Rendering the mood into the artwork failed: ${this.errors.join('\n')}`)
      }
      if (pixels.byteLength !== width * height * 4) {
        throw new Error(`Unexpected WebGPU readback size: ${pixels.byteLength} bytes.`)
      }
      const canvas = new OffscreenCanvas(width, height)
      const context = canvas.getContext('2d')
      if (!context) {
        throw new Error('Could not create a 2D canvas context for the artwork.')
      }
      const data = new Uint8ClampedArray(pixels.buffer as ArrayBuffer, pixels.byteOffset, pixels.byteLength)
      context.putImageData(new ImageData(data, width, height), 0, 0)
      return {
        image: await canvas.convertToBlob({
          type: 'image/webp',
          quality: 0.94,
        }),
        width,
        height,
      }
    } finally {
      this.renderer.setRenderTarget(null)
      image.dispose()
      bitmap.close()
    }
  }

  /** The material that renders `moods` into the image, built the first time they come in this order at their peak times. */
  private material(moods: ReadonlyArray<Mood>) {
    const key = moods.map(mood => `${mood.id}@${mood.peakTime ?? 0}`).join('+')
    let material = this.materials.get(key)
    if (!material) {
      material = new NodeMaterial
      material.name = `mood-artwork:${key}`
      // The screens branch and keep variables, which takes a shader function, like the render pipeline’s.
      material.fragmentNode = Fn(() => {
        const frame = (this.source.sample(screenUV) as Node<'vec4'>).toVar('moodArtworkFrame')
        return vec4(drawMoods(frame.rgb, moods), frame.a)
      })()
      this.materials.set(key, material)
    }
    return material
  }
}

/** the one renderer of the page, made for the first artwork and released a minute after the last one finished */
let shared: {
  /** how many artworks it is rendering or has queued */
  holders: number
  idle: ReturnType<typeof setTimeout> | undefined
  renderer: MoodArtworkRenderer
} | undefined

/** `source` with `moods` rendered into it, see {@link MoodArtworkRenderer}. */
export async function renderMoodArtwork(source: MoodArtworkSource, moods: ReadonlyArray<Mood>, options?: MoodArtworkOptions) {
  shared ??= {
    renderer: new MoodArtworkRenderer,
    holders: 0,
    idle: undefined,
  }
  const current = shared
  clearTimeout(current.idle)
  current.holders++
  try {
    return await current.renderer.render(source, moods, options)
  } finally {
    if (--current.holders === 0) {
      current.idle = setTimeout(() => {
        if (shared === current) {
          shared = undefined
        }
        current.renderer.dispose()
      }, idleMs)
    }
  }
}
