import {DataUtils, HalfFloatType, OrthographicCamera, RenderTarget, Scene, WebGPURenderer} from 'three/webgpu'

import KnotLightPanels from '../../packages/knot-materials/src/KnotLightPanels.ts'

/** Offscreen WebGPU regression: no player input, camera changes or visible canvas. */
export default async function verifyKnotLights() {
  const panels = new KnotLightPanels([0, 1, 2].map(slot => ({
    id: `0:${slot}`,
    position: [(slot - 1) * 3, 5, 0] as [number, number, number],
    row: 0,
    slot,
  })))
  const scene = new Scene
  scene.add(panels.housings, panels.diffusers)
  const camera = new OrthographicCamera(-4.5, 4.5, 1.5, -1.5, 0.1, 10)
  camera.up.set(0, 0, 1)
  camera.lookAt(0, 5, 0)
  const renderer = new WebGPURenderer({
    canvas: document.createElement('canvas'),
    antialias: false,
  })
  // RGBA16F rows are 256-byte aligned, so readback has no padding between rows.
  const target = new RenderTarget(960, 320, {type: HalfFloatType})
  const errors: Array<string> = []
  try {
    await renderer.init()
    const {device} = renderer.backend as typeof renderer.backend & {device: GPUDevice}
    device.addEventListener('uncapturederror', event => errors.push(event.error.message))
    renderer.setRenderTarget(target)
    // the red channel in the middle of each pane
    const sample = async () => {
      renderer.render(scene, camera)
      const pixels = await renderer.readRenderTargetPixelsAsync(target, 0, 0, 960, 320)
      return [160, 480, 800].map(x => {
        const value = pixels[(160 * 960 + x) * 4]
        return pixels instanceof Uint16Array ? DataUtils.fromHalfFloat(value) : value
      })
    }
    const before = await sample()
    assert(before.every(value => value > 3), `Lit faces are not HDR emitters: ${JSON.stringify(before)}`)
    panels.setIntensity(1, 0.4)
    panels.setIntensity(2, 0)
    const after = await sample()
    assert(after[1] > 1 && after[1] < 2, `A dimmed face did not follow its GPU instance attribute: ${JSON.stringify(after)}`)
    assert(after[2] < 0.2, `A dark face still emits: ${JSON.stringify(after)}`)
    assert(after[0] > 3, 'A neighboring lit face was changed.')
    assert(errors.length === 0, errors.join('\n'))
    return {
      before,
      after,
      errors,
    }
  } finally {
    panels.dispose()
    target.dispose()
    await renderer.dispose()
  }
}

function assert(value: unknown, message: string): asserts value {
  if (!value) {
    throw new Error(message)
  }
}
