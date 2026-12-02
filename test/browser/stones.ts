import {AmbientLight, DataUtils, DirectionalLight, HalfFloatType, Mesh, OrthographicCamera, PlaneGeometry, RenderTarget, Scene, WebGPURenderer} from 'three/webgpu'

import {createStone} from '../../src/stones/index.ts'
import {stoneIds} from '../../src/stones/lib/stoneIds.ts'

/** A flat, evenly lit cut with no UVs: all variation has to come from the stone, not the geometry or lighting. */
export default async function verifyStones() {
  const size = 192
  const renderer = new WebGPURenderer({canvas: document.createElement('canvas')})
  const target = new RenderTarget(size, size, {type: HalfFloatType})
  const cut = new PlaneGeometry(4, 4)
  cut.deleteAttribute('uv')
  const scene = new Scene
  const sun = new DirectionalLight(0xFF_FF_FF, 2)
  sun.position.set(-2, 1, 3)
  scene.add(sun, new AmbientLight(0xFF_FF_FF, 0.6))
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 10)
  camera.position.z = 2
  const errors: Array<string> = []
  try {
    await renderer.init()
    const {device} = renderer.backend as typeof renderer.backend & {device: GPUDevice}
    device.addEventListener('uncapturederror', event => errors.push(event.error.message))
    renderer.setClearColor(0, 0)
    renderer.setRenderTarget(target)
    for (const id of stoneIds) {
      const material = createStone(id)
      const mesh = new Mesh(cut, material)
      scene.add(mesh)
      const read = async () => {
        renderer.render(scene, camera)
        const raw = await renderer.readRenderTargetPixelsAsync(target, 0, 0, size, size) as Uint16Array
        return Float32Array.from(raw, DataUtils.fromHalfFloat)
      }
      try {
        for (const zoom of [1, 8]) {
          camera.zoom = zoom
          camera.updateProjectionMatrix()
          const pixels = await read()
          let low = Infinity
          let high = 0
          for (let i = 0; i < pixels.length; i += 4) {
            const luma = pixels[i] * 0.2126 + pixels[i + 1] * 0.7152 + pixels[i + 2] * 0.0722
            if (!Number.isFinite(luma) || pixels[i + 3] !== 1) {
              throw new Error(`${id}: missing or nonfinite pixels at zoom ${zoom}.`)
            }
            low = Math.min(low, luma)
            high = Math.max(high, luma)
          }
          if (high - low < 0.001) {
            throw new Error(`${id}: the cut is blank or a flat color at zoom ${zoom}.`)
          }
          // Moving the cut and the eye together must not make a new pattern appear in the stone.
          mesh.position.set(6, -2, 4)
          camera.position.copy(mesh.position)
          camera.position.z += 2
          const moved = await read()
          let error = 0
          let energy = 0
          for (const [i, element] of moved.entries()) {
            if (i % 4 === 3) {
              continue
            }
            error += Math.abs(pixels[i] - element)
            energy += pixels[i]
          }
          if (!(error <= energy * 0.002)) {
            throw new Error(`${id}: moving the stone changed the cut at zoom ${zoom} (relative error ${error / energy}).`)
          }
          mesh.position.set(0, 0, 0)
          camera.position.set(0, 0, 2)
        }
      } finally {
        scene.remove(mesh)
        material.dispose()
      }
    }
    await device.queue.onSubmittedWorkDone()
    if (errors.length) {
      throw new Error(errors.join('\n'))
    }
    return {stones: stoneIds}
  } finally {
    renderer.setRenderTarget(null)
    target.dispose()
    cut.dispose()
    await renderer.dispose()
  }
}
