import {expect, spyOn, test} from 'bun:test'

import {DirectionalLight, PerspectiveCamera, RTTNode, Scene} from 'three/webgpu'

import {GalleryRenderer} from '../../src/lib/rendering/GalleryRenderer.ts'
import GalleryRenderPipeline from '../../src/lib/rendering/GalleryRenderPipeline.ts'
import {graphicsProfiles} from '../../src/lib/rendering/graphicsMode.ts'
import {getRenderPipelineSettings} from '../../src/lib/rendering/renderPipelineSettings.ts'

test('the color passes for sun shafts, TRAA and zoom need no depth and are released with their pipeline', () => {
  const renderer = new GalleryRenderer({canvas: {style: {}} as HTMLCanvasElement}, 'heavy')
  const scene = new Scene
  const sun = new DirectionalLight
  sun.castShadow = true
  scene.add(sun)
  const settings = getRenderPipelineSettings(graphicsProfiles.heavy, 'traa')
  const pipeline = new GalleryRenderPipeline(renderer, scene, new PerspectiveCamera, {settings})
  const {effects} = pipeline as unknown as {effects: Array<unknown>}
  const targets = effects.filter(effect => effect instanceof RTTNode).map(node => node.renderTarget!)
  const disposals = targets.map(target => spyOn(target, 'dispose'))
  pipeline.dispose()
  expect(targets).toHaveLength(3)
  for (const [index, target] of targets.entries()) {
    expect(target.depthBuffer).toBe(false)
    expect(disposals[index]).toHaveBeenCalledTimes(1)
  }
})
