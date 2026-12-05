import {DataTexture, DataUtils, HalfFloatType, OrthographicCamera, RenderTarget, Scene, WebGPURenderer} from 'three/webgpu'

import {avatarTransitions} from '../../src/lib/gallery/fusion/avatarTransitions.ts'
import PortalCore from '../../src/lib/gallery/fusion/PortalCore.ts'

const size = 256
/** Mean channel difference across the image, ignoring alpha. */
function difference(a: Float32Array, b: Float32Array) {
  let total = 0
  for (let i = 0; i < a.length; i += 4) {
    total += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])
  }
  return total / (a.length / 4 * 3)
}
const assert: (condition: boolean, message: string) => asserts condition = (condition, message) => {
  if (!condition) {
    throw new Error(message)
  }
}

/** Checks the four motifs on one real WebGPU portal without taking over the page’s renderer. */
export default async function verifyFusionAvatars() {
  const renderer = new WebGPURenderer({canvas: document.createElement('canvas')})
  const target = new RenderTarget(size, size, {type: HalfFloatType})
  const portal = new PortalCore
  const scene = new Scene
  scene.add(portal)
  const camera = new OrthographicCamera(-1.25, 1.25, 1.25, -1.25, 0.01, 10)
  camera.position.z = 3
  // Color bars as the work, a solid cyan for the second ingredient during the confluence.
  const work = new DataTexture(new Uint8Array([250, 110, 25, 255, 230, 155, 45, 255, 244, 85, 53, 255, 195, 192, 170, 255]), 2, 2)
  const partner = new DataTexture(new Uint8Array([14, 124, 189, 255]), 1, 1)
  work.needsUpdate = true
  partner.needsUpdate = true
  portal.image.value = work
  portal.ingredients[0].value = work
  portal.ingredients[1].value = partner
  const {uniforms} = portal
  uniforms.radius.value = 1
  uniforms.energy.value = 0.85
  uniforms.lens.value = 0
  uniforms.clock.value = 6.18
  uniforms.core.value.set('#140b2e')
  uniforms.swirl.value.set('#77b6f1')
  uniforms.rim.value.set('#ffda93')
  const errors: Array<string> = []
  try {
    await renderer.init()
    const {device} = renderer.backend as typeof renderer.backend & {device: GPUDevice}
    device.addEventListener('uncapturederror', event => errors.push(event.error.message))
    renderer.setRenderTarget(target)
    const read = async (clarity: number) => {
      uniforms.clarity.value = clarity
      renderer.render(scene, camera)
      const raw = await renderer.readRenderTargetPixelsAsync(target, 0, 0, size, size) as Uint16Array
      const pixels = Float32Array.from(raw, DataUtils.fromHalfFloat)
      assert(errors.length === 0, errors.join('\n'))
      assert(pixels.every(Number.isFinite), 'The portal produced nonfinite colors.')
      return pixels
    }
    const empty = await read(0)
    const settled = await read(1)
    assert(difference(settled, empty) > 0.05, 'The settled work is not visible.')
    uniforms.marble.value = 1
    const result = await read(0.75)
    uniforms.marble.value = 0
    assert(difference(result, await read(0.75)) > 0.03, 'The ingredients did not marble together.')
    const halfway: Array<Float32Array> = []
    const readings = []
    for (const [name, transition] of Object.entries(avatarTransitions)) {
      uniforms.avatarTransition.value = transition
      uniforms.ingredient.value = true
      assert(difference(await read(0), empty) === 0, `${name} is visible between turns.`)
      assert(difference(await read(1), settled) < 0.002, `${name} distorts the settled picture.`)
      const revealing = await read(0.5)
      const differences = halfway.map(other => difference(revealing, other))
      assert(differences.every(delta => delta > 0.02), `${name} looks too much like another transition.`)
      halfway.push(revealing)
      uniforms.ingredient.value = false
      uniforms.marble.value = 1
      assert(difference(await read(0.75), result) === 0, `${name} changes the result’s confluence.`)
      uniforms.marble.value = 0
      readings.push({
        name,
        differences,
      })
    }
    return readings
  } finally {
    portal.dispose()
    work.dispose()
    partner.dispose()
    target.dispose()
    await renderer.dispose()
  }
}
