import type {Mood, MoodId} from '../../src/moods/index.ts'
import type {NodeFrame} from 'three/webgpu'

import {WebgpuRenderer} from 'three-fiber-game'
import {screenUV, texture, vec4} from 'three/tsl'
import {CanvasTexture, RenderPipeline} from 'three/webgpu'

import {canvasImage} from '../../src/lib/gallery/artworkImage.ts'
import fusionCanvas from '../../src/lib/gallery/fusion/fusionCanvas.ts'
import FusionRecipe, {itemIngredient, portraitIngredient} from '../../src/lib/gallery/fusion/FusionRecipe.ts'
import {gradeMood, paintMoodGrades} from '../../src/lib/rendering/moodGrade.ts'
import {drawMoodScreens, showMoodScreens} from '../../src/lib/rendering/moodScreens.ts'
import {moods, moodScreens} from '../../src/moods/index.ts'

const width = 307
const height = 201
const assert = (condition: boolean, message: string) => {
  if (!condition) {
    throw new Error(message)
  }
}
const pixels = async (blob: Blob) => {
  const bitmap = await createImageBitmap(blob)
  try {
    assert(bitmap.width === width && bitmap.height === height, 'The artwork changed size.')
    const canvas = new OffscreenCanvas(width, height)
    const context = canvas.getContext('2d')!
    context.drawImage(bitmap, 0, 0)
    return context.getImageData(0, 0, width, height).data
  } finally {
    bitmap.close()
  }
}
const difference = (a: Uint8ClampedArray, b: Uint8ClampedArray) => a.reduce((sum, channel, index) => sum + Math.abs(channel - b[index]), 0) / a.length

/** Compares encoded AI-less fusion results to the live grade + screen pipeline over the same asymmetric image at a known frame time. Run standalone: the live mixer uniforms in this fixture are its own. */
export default async function verifyMoodArtwork() {
  const base = new OffscreenCanvas(width, height)
  const context = base.getContext('2d')!
  const gradient = context.createLinearGradient(0, height, width, 0)
  gradient.addColorStop(0, '#f4ab82')
  gradient.addColorStop(1, '#1a3457')
  context.fillStyle = gradient
  context.fillRect(0, 0, width, height)
  context.clearRect(20, 10, 36, 24)
  const image = await base.convertToBlob({type: 'image/png'})
  context.fillStyle = '#438771'
  context.fillRect(0, 0, width, height)
  const other = await base.convertToBlob({type: 'image/png'})
  const canvas = new OffscreenCanvas(width, height)
  const renderer = new WebgpuRenderer({
    canvas,
    alpha: true,
  })
  const ink = new CanvasTexture(base)
  ink.flipY = false
  const live = drawMoodScreens(gradeMood(texture(ink, screenUV)), moodScreens)
  const pipeline = new RenderPipeline(renderer, vec4(live.rgb.mul(live.a), live.a))
  pipeline.outputColorTransform = false
  const report: Record<string, number> = {}
  try {
    await renderer.init()
    const capture = async (seconds: number) => {
      const {nodeFrame} = (renderer as typeof renderer & {_nodes: {nodeFrame: NodeFrame}})._nodes
      nodeFrame.frameId++
      nodeFrame.time = seconds
      pipeline.render()
      const shot = await canvasImage(canvas)
      return pixels(shot.image)
    }
    const cases: ReadonlyArray<ReadonlyArray<MoodId>> = [['spook'], ['halloween'], ['horror'], ['paint'], ['impasto'], ['frost'], ['horror', 'frost']]
    for (const ids of cases) {
      const sources = ids.length > 1 ? [image, other] : [image]
      ink.image = await fusionCanvas(sources)
      ink.needsUpdate = true
      const overlays = ids.map((id): Mood => moods[id])
      paintMoodGrades(overlays.flatMap(({grade}) => (grade ? {
        grade,
        amount: 1,
      } : [])))
      const screens = overlays.flatMap(mood => mood.screen ?? [])
      for (const screen of screens) {
        screen.hide()
        screen.show({
          arrival: 1,
          progress: 1,
          strength: 1,
        })
        screen.staying(0) // arrived in full at shader time zero
      }
      showMoodScreens(screens)
      const time = (overlays.at(-1)?.peakTime ?? 0) / 1000
      const expected = await capture(time)
      if (time) {
        assert(difference(expected, await capture(0)) > 1, 'The reference never advanced to the chosen peak.')
      }
      // Bake while the live uniforms tell a completely different story.
      for (const screen of screens) {
        screen.hide()
      }
      showMoodScreens([])
      paintMoodGrades([{
        grade: moods.spook.grade,
        amount: 0.3,
      }])
      const before = await capture(91)
      const recipe = new FusionRecipe([
        ...sources.map(source => portraitIngredient({source})),
        ...ids.map(mood => itemIngredient('Orb', {contributions: [{
          kind: 'instruction',
          instruction: 'Transform the artwork.',
          mood,
        }]})),
      ])
      const result = await recipe.local()
      const label = ids.join(' + ')
      assert(result.width === width && result.height === height && result.image.type === 'image/webp', `${label}: invalid artwork result.`)
      const baked = await pixels(result.image)
      assert(baked[(18 * width + 32) * 4 + 3] === 0, `${label}: lost transparency or flipped the artwork.`)
      const error = difference(baked, expected)
      // Half-float rounding between two overlays can also change the lossy WebP encoder’s choice of blocks.
      assert(error < (ids.length > 1 ? 1.5 : 0.5), `${label}: mean channel difference from the live mood was ${error} / 255.`)
      assert(difference(before, await capture(91)) === 0, `${label}: baking changed the live frame.`)
      report[label] = error
    }
    return report
  } finally {
    showMoodScreens([])
    paintMoodGrades([])
    pipeline.dispose()
    ink.dispose()
    await renderer.dispose()
  }
}
