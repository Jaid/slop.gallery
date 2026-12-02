import type {Material} from 'three/webgpu'

import {AmbientLight, DataTexture, DataUtils, DirectionalLight, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshBasicNodeMaterial, PerspectiveCamera, PlaneGeometry, RenderTarget, Scene, SRGBColorSpace, WebGPURenderer} from 'three/webgpu'

import {canvasMaterials} from '../../src/canvas_materials/index.ts'
import {orbCanvasMaterialIds} from '../../src/canvas_materials/lib/canvasMaterialIds.ts'

const side = 256
/** Draw every orb’s actual canvas shader at two angles and at minification, with no gallery scene or UI. */
export default async function verify() {
  const renderer = new WebGPURenderer
  renderer.setClearColor(0, 0)
  const target = new RenderTarget(side, side, {type: HalfFloatType})
  const geometry = new PlaneGeometry(1.05, 1.05)
  const texture = proofTexture()
  const flat = new MeshBasicNodeMaterial({
    map: texture,
    toneMapped: false,
  })
  const finishes = orbCanvasMaterialIds.map(id => ({
    id,
    material: canvasMaterials[id].createMaterial(texture, {
      width: 1.05,
      height: 1.05,
    }),
  }))
  const errors: Array<string> = []
  try {
    await renderer.init()
    const {device} = renderer.backend as typeof renderer.backend & {device: GPUDevice}
    device.addEventListener('uncapturederror', event => errors.push(event.error.message))
    renderer.setRenderTarget(target)
    const scene = new Scene
    const key = new DirectionalLight(0xFF_F8_EC, 1.6)
    key.position.set(-1, 0.75, 1.4)
    const print = new Mesh<PlaneGeometry, Material>(geometry, flat)
    scene.add(print, key, new AmbientLight(0xFF_F9_F2, 1.65))
    const camera = new PerspectiveCamera(30, 1, 0.05, 100)
    const read = async (label: string, material: typeof print.material) => {
      print.material = material
      renderer.render(scene, camera)
      const raw = await renderer.readRenderTargetPixelsAsync(target, 0, 0, side, side) as Uint16Array
      const pixels = Float32Array.from(raw, DataUtils.fromHalfFloat)
      assert(pixels.every(value => Number.isFinite(value) && value >= 0), `${label}: invalid HDR pixels.`)
      return pixels
    }
    const results = []
    for (const [view, position] of [
      ['front', [0, 0, 2.03]],
      ['raking', [1.32, -0.21, 1.75]],
      ['distant', [3, 0.15, 9]],
    ] as const) {
      camera.position.set(position[0], position[1], position[2])
      camera.lookAt(0, 0, 0)
      const reference = await read('uncoated print', flat)
      for (const {id, material} of finishes) {
        const change = difference(await read(id, material), reference)
        if (view === 'raking') {
          assert(change > 0.001, `${id}: no visible finish under raking light.`)
        }
        if (id === 'clear-glaze' && view === 'front') {
          assert(change < 0.02, `${id}: the glaze changed too much of the original ink (${change}).`)
        }
        results.push({
          view,
          id,
          change,
        })
      }
    }
    await device.queue.onSubmittedWorkDone()
    assert(!errors.length, errors.join('\n'))
    return results
  } finally {
    renderer.setRenderTarget(null)
    for (const {material} of finishes) {
      material.dispose()
    }
    flat.dispose()
    texture.dispose()
    geometry.dispose()
    target.dispose()
    await renderer.dispose()
  }
}
/** A print with large light and dark regions, colored enough to show if the glaze shifts its ink. */
function proofTexture() {
  const size = 128
  const bytes = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const light = y < size / 2 ? 110 : 28
      bytes.set([light + x, light + Math.floor(x / 2), light + 37, 255], (y * size + x) * 4)
    }
  }
  const texture = new DataTexture(bytes, size, size)
  texture.colorSpace = SRGBColorSpace
  texture.generateMipmaps = true
  texture.minFilter = LinearMipmapLinearFilter
  texture.magFilter = LinearFilter
  texture.needsUpdate = true
  return texture
}
/** Mean absolute RGB difference in linear light over the reference print’s visible pixels. */
function difference(pixels: Float32Array, reference: Float32Array) {
  let sum = 0
  let count = 0
  for (let i = 0; i < reference.length; i += 4) {
    if (reference[i + 3] < 0.99) {
      continue
    }
    assert(pixels[i + 3] > 0.99, 'The finish cut a hole in the print.')
    for (let channel = 0; channel < 3; channel++) {
      sum += Math.abs(pixels[i + channel] - reference[i + channel])
    }
    count += 3
  }
  assert(count > 600, 'Too little of the reference print rendered.')
  return sum / count
}
function assert(value: unknown, message: string): asserts value {
  if (!value) {
    throw new Error(message)
  }
}
