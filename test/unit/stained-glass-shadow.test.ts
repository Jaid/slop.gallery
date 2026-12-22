import type {NodeBuilder} from 'three/webgpu'

import {expect, test} from 'bun:test'

import {bool} from 'three/tsl'
import {DirectionalLight, RenderTarget} from 'three/webgpu'

import StainedGlassShadowNode from '../../src/lib/rendering/StainedGlassShadowNode.ts'

test('the shadow map under stained glass has a color for its tint, though the renderer transmits no other shadows', () => {
  const light = new DirectionalLight
  const builder = {
    createRenderTarget: (...options: ConstructorParameters<typeof RenderTarget>) => new RenderTarget(...options),
    renderer: {
      shadowMap: {
        transmitted: false,
      },
    },
  } as unknown as NodeBuilder
  const node = new StainedGlassShadowNode(light, () => bool(true))
  const {depthTexture, shadowMap} = node.setupRenderTarget(light.shadow, builder)
  expect(shadowMap.texture).toBeDefined()
  expect(shadowMap.depthTexture).toBe(depthTexture)
  expect(depthTexture.renderTarget).toBe(shadowMap)
  expect([shadowMap.width, shadowMap.height]).toEqual(light.shadow.mapSize.toArray())
})
