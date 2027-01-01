import {float, texture, uv, vec4} from 'three/tsl'
import {DataTexture, FloatType, NodeMaterial, QuadMesh, RenderTarget, RGBAFormat, WebGPURenderer} from 'three/webgpu'

import {gt7ToneMapping} from '../../src/main.ts'

type Rgb = [number, number, number]

/** Maps each color by the shader, at the exposure, and reads it back. */
const mapColors = async (colors: ReadonlyArray<Rgb>, exposure: number) => {
  const renderer = new WebGPURenderer
  await renderer.init()
  const source = new DataTexture(new Float32Array(colors.flatMap(color => [...color, 1])), colors.length, 1, RGBAFormat, FloatType)
  source.needsUpdate = true
  const material = new NodeMaterial
  material.fragmentNode = vec4(gt7ToneMapping(texture(source, uv()).rgb, float(exposure)), 1)
  const target = new RenderTarget(colors.length, 1, {
    type: FloatType,
    depthBuffer: false,
  })
  renderer.setRenderTarget(target)
  const quad = new QuadMesh(material)
  quad.render(renderer)
  const pixels = await renderer.readRenderTargetPixelsAsync(target, 0, 0, colors.length, 1)
  return {
    colors: colors.map((_, index) => [...pixels.slice(index * 4, index * 4 + 3)] as Rgb),
    webGPU: 'isWebGPUBackend' in renderer.backend,
  }
}

export type MapColors = typeof mapColors

Object.assign(globalThis, {mapColors})
