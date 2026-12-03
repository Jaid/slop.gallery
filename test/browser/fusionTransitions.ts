import {Color, DataTexture, OrthographicCamera, RenderTarget, Scene, SRGBColorSpace, WebGPURenderer} from 'three/webgpu'

import PortalCore from '../../src/lib/gallery/fusion/PortalCore.ts'
import {fusionTransitions} from '../../src/lib/gallery/fusion/transition.ts'

const size = 256
const assert: (condition: boolean, message: string) => asserts condition = (condition, message) => {
  if (!condition) {
    throw new Error(message)
  }
}
/** Renders the real portal material on a detached WebGPU renderer, without changing the running page. */
export default async function verify() {
  const renderer = new WebGPURenderer({
    canvas: document.createElement('canvas'),
    antialias: false,
  })
  const target = new RenderTarget(size, size)
  const scene = new Scene
  scene.background = new Color(0x15_13_27)
  const camera = new OrthographicCamera(-1.3, 1.3, 1.3, -1.3, 0.1, 10)
  camera.position.z = 3
  camera.updateMatrixWorld()
  const core = new PortalCore
  scene.add(core)
  core.uniforms.radius.value = 1
  core.uniforms.energy.value = 1
  core.uniforms.lens.value = 0
  core.uniforms.core.value.set(0x10_10_28)
  core.uniforms.swirl.value.set(0x30_70_C0)
  core.uniforms.rim.value.set(0xD0_E8_FF)
  core.uniforms.clock.value = 7.7
  core.uniforms.phase.value = 2
  const image = picture()
  const other = picture(true)
  core.image.value = image
  const errors: Array<string> = []
  try {
    await renderer.init()
    const backend = renderer.backend as typeof renderer.backend & {device: GPUDevice}
    backend.device.addEventListener('uncapturederror', event => errors.push(event.error.message))
    let pipelines = 0
    const createPipeline = backend.device.createRenderPipeline.bind(backend.device)
    backend.device.createRenderPipeline = descriptor => {
      pipelines++
      return createPipeline(descriptor)
    }
    const createPipelineAsync = backend.device.createRenderPipelineAsync.bind(backend.device)
    backend.device.createRenderPipelineAsync = descriptor => {
      pipelines++
      return createPipelineAsync(descriptor)
    }
    renderer.setSize(size, size, false)
    renderer.setRenderTarget(target)
    const capture = async (transition: number, clarity: number, surfacing: number, alternate = false) => {
      core.uniforms.transition.value = transition
      core.uniforms.clarity.value = clarity
      core.uniforms.surfacing.value = surfacing
      core.image.value = alternate ? other : image
      renderer.render(scene, camera)
      return new Uint8Array(await renderer.readRenderTargetPixelsAsync(target, 0, 0, size, size))
    }
    // Preparing one portal compiles the same shader all four motifs will use.
    await capture(0, 0, 1)
    const preparedPipelines = pipelines
    assert(preparedPipelines > 0, 'The portal did not compile a pipeline')
    const hidden: Array<Uint8Array> = []
    const held: Array<Uint8Array> = []
    const arriving: Array<Uint8Array> = []
    const leaving: Array<Uint8Array> = []
    for (const [transition, fusionTransition] of fusionTransitions.entries()) {
      hidden.push(await capture(transition, 0, 1))
      held.push(await capture(transition, 1, 1))
      arriving.push(await capture(transition, 0.5, 1))
      leaving.push(await capture(transition, 0.5, 0))
      // Neither a new nor a late image may show through at the turn boundary.
      const swapped = await capture(transition, 0, 1, true)
      assert(difference(hidden[transition], swapped) < 0.05, `${fusionTransition} leaks an image at clarity 0`)
      const changed = await capture(transition, 1, 1, true)
      assert(difference(held[transition], changed) > 10, `${fusionTransition} does not show the held image`)
      assert(difference(hidden[transition], arriving[transition]) > 3, `${fusionTransition} has no visible arrival`)
      assert(difference(held[transition], leaving[transition]) > 3, `${fusionTransition} has no visible departure`)
    }
    const distances: Record<string, number> = {}
    for (let a = 0; a < fusionTransitions.length; a++) {
      assert(difference(hidden[0], hidden[a]) < 0.05, `${fusionTransitions[a]} changes the empty portal`)
      assert(difference(held[0], held[a]) < 0.1, `${fusionTransitions[a]} leaves seams or moves the finished image`)
      for (let b = a + 1; b < fusionTransitions.length; b++) {
        const distance = difference(arriving[a], arriving[b])
        distances[`${fusionTransitions[a]}/${fusionTransitions[b]}`] = Number(distance.toFixed(2))
        assert(distance > 2, `${fusionTransitions[a]} and ${fusionTransitions[b]} do not look distinct`)
      }
    }
    // Tall and wide images have the same seamless endpoints as square ones.
    for (const aspect of [0.5, 2]) {
      core.uniforms.aspect.value = aspect
      const empty = await capture(0, 0, 1)
      const whole = await capture(0, 1, 1)
      for (const [transition, id] of fusionTransitions.entries()) {
        assert(difference(empty, await capture(transition, 0, 1)) < 0.05, `${id} changes the empty portal at aspect ${aspect}`)
        assert(difference(whole, await capture(transition, 1, 1)) < 0.1, `${id} changes the finished image at aspect ${aspect}`)
      }
    }
    core.uniforms.aspect.value = 1
    core.ingredients[0].value = image
    core.ingredients[1].value = other
    core.uniforms.ingredientCount.value = 2
    core.uniforms.marble.value = 1
    core.uniforms.crystal.value = 0
    for (const [transition, id] of fusionTransitions.entries()) {
      const marbled = await capture(transition, 1, 1)
      assert(difference(held[transition], marbled) > 3, `${id} loses the confluence`)
    }
    core.uniforms.crystal.value = 1.2
    for (const [transition, id] of fusionTransitions.entries()) {
      const crystal = await capture(transition, 1, 1)
      assert(difference(held[transition], crystal) < 1, `${id} does not resolve the confluence into the result`)
    }
    assert(pipelines === preparedPipelines, `A transition compiled ${pipelines - preparedPipelines} new pipelines`)
    await backend.device.queue.onSubmittedWorkDone()
    assert(errors.length === 0, errors.join('\n'))
    return {
      distances,
      preparedPipelines,
      errors,
    }
  } finally {
    image.dispose()
    other.dispose()
    core.dispose()
    target.dispose()
    await renderer.dispose()
  }
}
/** A high-contrast image whose pixels cannot be confused with the portal’s blue vortex. */
function picture(inverted = false) {
  const data = new Uint8Array(64 * 64 * 4)
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const index = (y * 64 + x) * 4
      data[index] = inverted ? 20 : 220
      data[index + 1] = (x * 4 + (inverted ? 90 : 0)) % 256
      data[index + 2] = (y * 4 + (inverted ? 120 : 0)) % 256
      data[index + 3] = 255
    }
  }
  const texture = new DataTexture(data, 64, 64)
  texture.colorSpace = SRGBColorSpace
  texture.needsUpdate = true
  return texture
}
/** Mean channel difference within the inner disc, leaving out the unchanged glow and halo. */
function difference(a: Uint8Array, b: Uint8Array) {
  let sum = 0
  let count = 0
  for (let y = 64; y < 192; y++) {
    for (let x = 64; x < 192; x++) {
      const index = (y * size + x) * 4
      for (let channel = 0; channel < 3; channel++) {
        sum += Math.abs(a[index + channel] - b[index + channel])
        count++
      }
    }
  }
  return sum / count
}
