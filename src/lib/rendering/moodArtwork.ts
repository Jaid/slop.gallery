import type Mood from '#src/moods/base/Mood.ts'
import type {SizedImage} from '../gallery/ImageImporter.ts'
import type {Node} from 'three/webgpu'

import {WebgpuRenderer} from 'three-fiber-game'
import {Fn, screenUV, texture, vec4} from 'three/tsl'
import {LinearFilter, NoColorSpace, NodeMaterial, QuadMesh, RenderTarget, Texture, UnsignedByteType} from 'three/webgpu'

import {heldScreenState} from '#src/moods/base/MoodScreen.ts'

import {gradeNodes, mapGrade} from './moodGrade.ts'

type DetachedRenderer = WebgpuRenderer & {
  _animation: {stop: () => void}
}

/** the longest edge of an artwork with moods rendered into it, in pixels */
export const moodArtworkEdge = 2048
/** how long the renderer is kept after its last artwork, in ms, as its GPU device is only needed for the occasional fusion made without AI */
const idleMs = 60_000
const animationKey = '_animation' as const

/**
 * Lays `moods` over `color`, a color in display space, one after another in their order, each as it looks over the finished frame of the world: its gradient map first, then its screen, drawn as it stands once the mood has arrived in full and held on until its {@link Mood.peakTime}.
 * The tints a mood gives the world’s lights have nothing to light in a picture and are left out.
 */
export function drawMoods(color: Node<'vec3'>, moods: ReadonlyArray<Mood>): Node<'vec3'> {
  let drawn = color
  for (const mood of moods) {
    if (mood.grade) {
      drawn = mapGrade(drawn, gradeNodes(mood.grade))
    }
    if (mood.screen) {
      drawn = mood.screen.draw(drawn, heldScreenState((mood.peakTime ?? 0) / 1000))
    }
  }
  return drawn
}

/**
 * A detached WebGPU renderer that renders moods into images, as the world shows them over the finished frame, so a fusion made locally without AI shows what its orb’s instructions would have brought about, as far as its mood tells it.
 * The image counts as the frame: its pixels go in as they are, sRGB like the frame after the output transform, the screens place what they draw by its size, and what comes out goes back as it is, without any further transform.
 * It has a shader for every combination of moods it renders, built on the first artwork with them, and renders one artwork at a time.
 */
export class MoodArtworkRenderer {
  private disposal?: Promise<void>
  private readonly errors: Array<string> = []
  private initialization?: Promise<void>
  private readonly materials = new Map<string, NodeMaterial>
  private readonly quad = new QuadMesh(new NodeMaterial)
  private readonly renderer = new WebgpuRenderer({antialias: false})
  /** the image the shaders sample, swapped for every artwork */
  private readonly source = texture(new Texture)
  /** settles once everything queued so far has finished */
  private tail: Promise<unknown> = Promise.resolve()
  private readonly target = new RenderTarget(1, 1, {
    type: UnsignedByteType,
    depthBuffer: false,
  })

  constructor() {
    this.target.texture.colorSpace = NoColorSpace
  }

  private get device() {
    return (this.renderer.backend as typeof this.renderer.backend & {device: GPUDevice}).device
  }

  /** whether the renderer has been disposed and takes no more work */
  get disposed() {
    return Boolean(this.disposal)
  }

  /** Releases the GPU device once whatever it is doing has finished. */
  async dispose() {
    this.disposal ??= (async () => {
      await this.tail.catch(() => {})
      for (const material of this.materials.values()) {
        material.dispose()
      }
      this.target.dispose()
      await this.renderer.dispose()
    })()
    return this.disposal
  }

  /** `source` with `moods` rendered into it, see {@link drawMoods}, at most {@link moodArtworkEdge} pixels on its longer edge, as a WebP. */
  async render(source: Blob, moods: ReadonlyArray<Mood>): Promise<SizedImage> {
    if (this.disposed) {
      throw new Error('The mood artwork renderer has been disposed.')
    }
    const job = this.tail.catch(() => {}).then(() => this.draw(source, moods))
    this.tail = job
    return job
  }

  private async draw(source: Blob, moods: ReadonlyArray<Mood>): Promise<SizedImage> {
    const bitmap = await createImageBitmap(source)
    const scale = Math.min(1, moodArtworkEdge / Math.max(bitmap.width, bitmap.height))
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
      // The screens read the moods’ held state instead of TSL’s `time` and their uniforms, so the renderer’s own clock never shows.
      this.renderer.setRenderTarget(this.target)
      await this.renderer.compileAsync(this.quad, this.quad.camera)
      this.quad.render(this.renderer)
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
      // Every pixel is opaque: the frame’s alpha is whatever the image had, which artworks never leave transparent.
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

  /** Requests the GPU device on the first call; three’s own animation loop stops, as the renderer draws only when it is asked to. */
  private async init() {
    this.initialization ??= (async () => {
      await this.renderer.init()
      ;(this.renderer as DetachedRenderer)[animationKey].stop()
      this.device.addEventListener('uncapturederror', event => this.errors.push(event.error.message))
    })()
    return this.initialization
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
        const frame = (this.source.sample(screenUV) as Node<'vec4'>).rgb.toVar('moodArtworkFrame')
        return vec4(drawMoods(frame, moods), 1)
      })()
      this.materials.set(key, material)
    }
    return material
  }
}

/** the one renderer of the page, made for the first artwork and released after a minute without one */
let shared: {
  idle: ReturnType<typeof setTimeout> | undefined
  renderer: MoodArtworkRenderer
} | undefined

/** `source` with `moods` rendered into it, see {@link MoodArtworkRenderer}. */
export async function renderMoodArtwork(source: Blob, moods: ReadonlyArray<Mood>) {
  shared ??= {
    renderer: new MoodArtworkRenderer,
    idle: undefined,
  }
  const current = shared
  clearTimeout(current.idle)
  try {
    return await current.renderer.render(source, moods)
  } finally {
    current.idle = setTimeout(() => {
      if (shared === current) {
        shared = undefined
      }
      current.renderer.dispose().catch((error: unknown) => console.error('Releasing the mood artwork renderer failed.', error))
    }, idleMs)
  }
}
