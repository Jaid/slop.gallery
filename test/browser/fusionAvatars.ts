import {DataTexture, OrthographicCamera, Scene, SRGBColorSpace, WebGPURenderer} from 'three/webgpu'

import {avatarTransitions} from '../../src/lib/gallery/fusion/avatarTransitions.ts'
import PortalCore from '../../src/lib/gallery/fusion/PortalCore.ts'

/** Draw a white ingredient in an unlit black portal so the actual pixels measure how much of the picture each transition reveals. */
export default async function verifyFusionAvatars() {
  const size = 128
  const renderer = new WebGPURenderer
  renderer.setSize(size, size)
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 10)
  camera.position.z = 2
  const scene = new Scene
  const core = new PortalCore
  scene.add(core)
  const white = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)
  white.colorSpace = SRGBColorSpace
  white.needsUpdate = true
  core.image.value = white
  const {uniforms} = core
  uniforms.radius.value = 1
  uniforms.clock.value = 6.15
  uniforms.core.value.setScalar(0)
  uniforms.rim.value.setScalar(0)
  uniforms.swirl.value.setScalar(0)
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d', {willReadFrequently: true})!
  const mask = (clarity: number) => {
    uniforms.clarity.value = clarity
    renderer.render(scene, camera)
    context.drawImage(renderer.domElement, 0, 0)
    const {data} = context.getImageData(0, 0, size, size)
    return Uint8Array.from({length: size ** 2}, (_, index) => Number(data[index * 4] > 127))
  }
  const count = (pixels: Uint8Array) => pixels.reduce((sum, value) => sum + value, 0)
  const midpoints: Array<Uint8Array> = []
  try {
    await renderer.init()
    for (const [name, id] of Object.entries(avatarTransitions)) {
      uniforms.avatarTransition.value = id
      const full = count(mask(1))
      if (count(mask(0)) !== 0 || full < size ** 2 * 0.6) {
        throw new Error(`${name} does not start hidden and settle into a full disc.`)
      }
      const middle = mask(0.5)
      const shown = count(middle)
      if (shown < full * 0.1 || shown > full * 0.9 || count(mask(0.25)) >= shown || count(mask(0.75)) <= shown) {
        throw new Error(`${name} does not progressively reveal the avatar.`)
      }
      for (const other of midpoints) {
        const different = middle.reduce((sum, pixel, i) => sum + Number(pixel !== other[i]), 0)
        if (different < full * 0.1) {
          throw new Error(`${name} duplicates another transition at half clarity.`)
        }
      }
      midpoints.push(middle)
    }
    return {verified: Object.keys(avatarTransitions)}
  } finally {
    core.dispose()
    white.dispose()
    await renderer.dispose()
  }
}
