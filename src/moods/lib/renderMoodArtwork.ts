import type Mood from '../base/Mood.ts'
import type {MoodId} from '../index.ts'
import type {Texture} from 'three/webgpu'

import {WebgpuRenderer} from 'three-fiber-game'
import {float, Fn, screenUV, texture, vec4} from 'three/tsl'
import {CanvasTexture, ColorManagement, HalfFloatType, LinearFilter, NodeMaterial, QuadMesh, RenderTarget} from 'three/webgpu'

import {canvasImage} from '#src/lib/gallery/artworkImage.ts'
import {MoodGradeLayer} from '#src/lib/rendering/moodGrade.ts'

import {moods} from '../index.ts'

/** Bakes each orb’s mood into the image or collage in ingredient order. A detached canvas keeps the gallery’s current frame, render settings and screen size out of the result. */
export default async function renderMoodArtwork(base: OffscreenCanvas, ids: ReadonlyArray<MoodId>) {
  const overlays = ids.map((id): Mood => moods[id]).filter(mood => mood.grade || mood.screen)
  if (!overlays.length) {
    return canvasImage(base)
  }
  const {width, height} = base
  const canvas = new OffscreenCanvas(width, height)
  const renderer = new WebgpuRenderer({
    canvas,
    alpha: true,
    depth: false,
  })
  // The canvas already contains display sRGB. Sample its bytes as-is and write display sRGB back without a second output transform.
  renderer.outputColorSpace = ColorManagement.workingColorSpace
  const artwork = new CanvasTexture(base)
  artwork.flipY = false // screenUV starts at the top left
  artwork.minFilter = LinearFilter
  artwork.generateMipmaps = false
  const material = new NodeMaterial
  material.depthTest = false
  material.depthWrite = false
  const quad = new QuadMesh(material)
  const intermediate: Array<RenderTarget> = []
  try {
    await renderer.init()
    let source: Texture = artwork
    for (const [index, mood] of overlays.entries()) {
      // Only a recipe with another orb to draw needs an intermediate; keep even the bright glints for the next overlay without another image encode.
      const target = index + 1 < overlays.length ? new RenderTarget(width, height, {
        depthBuffer: false,
        type: HalfFloatType,
      }) : null
      if (target) {
        intermediate.push(target)
      }
      renderer.setRenderTarget(target)
      material.fragmentNode = overlay(source, mood)
      material.premultipliedAlpha = !target // the WebGPU canvas is premultiplied, intermediate textures are not
      material.needsUpdate = true
      await renderer.compileAsync(quad, quad.camera)
      renderer.info.reset()
      renderer.render(quad, quad.camera)
      // Three skips the draw rather than rejecting compileAsync for an invalid pipeline. Never replace a work with an empty frame.
      if (!renderer.info.render.drawCalls) {
        throw new Error(`Could not render the “${mood.id}” mood onto the artwork.`)
      }
      if (target) {
        source = target.texture
      }
    }
    return await canvasImage(canvas)
  } finally {
    renderer.setRenderTarget(null)
    for (const target of intermediate) {
      target.dispose()
    }
    material.dispose()
    artwork.dispose()
    await renderer.dispose()
  }
}

/** A single mood over the artwork in display space: its actual gradient map, then its actual screen at full strength. Nothing reads or writes the live mixer or clock. */
function overlay(source: Texture, {grade, peakTime = 0, screen}: Mood) {
  const layer = grade && new MoodGradeLayer(grade)
  const seconds = float(peakTime / 1000)
  const full = float(1)
  return Fn(() => {
    const frame = texture(source, screenUV).toVar()
    const graded = layer?.draw(frame.rgb) ?? frame.rgb
    const drawn = screen?.draw(graded, {
      arrival: full,
      presence: full,
      stay: seconds,
      strength: full,
      time: seconds,
    }) ?? graded
    return vec4(drawn, frame.a)
  })()
}
