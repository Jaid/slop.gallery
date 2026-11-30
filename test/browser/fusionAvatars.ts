import {DataTexture, DataUtils, HalfFloatType, OrthographicCamera, RenderTarget, Scene, SRGBColorSpace, WebGPURenderer} from 'three/webgpu'

import {avatarTransitions} from '../../src/lib/gallery/fusion/avatarTransitions.ts'
import PortalCore from '../../src/lib/gallery/fusion/PortalCore.ts'

/** Probe inside the rim. Subtracting the same pose with a black avatar isolates the picture from its luminous edges, the vortex and the lens. */
export default async function verifyFusionAvatars() {
  const side = 128
  const renderer = new WebGPURenderer({canvas: document.createElement('canvas')})
  const target = new RenderTarget(side, side, {type: HalfFloatType})
  const camera = new OrthographicCamera(-0.6, 0.6, 0.6, -0.6, 0.1, 10)
  camera.position.z = 2
  const scene = new Scene
  const core = new PortalCore
  const {uniforms} = core
  scene.add(core)
  const inks = [0, 255].map(red => {
    const ink = new DataTexture(new Uint8Array([red, 0, 0, 255]), 1, 1)
    ink.colorSpace = SRGBColorSpace
    ink.needsUpdate = true
    return ink
  })
  try {
    await renderer.init()
    renderer.setSize(side, side)
    renderer.setRenderTarget(target)
    uniforms.radius.value = 1
    uniforms.energy.value = 1
    uniforms.clock.value = 7
    const coverage = async (clarity: number) => {
      uniforms.clarity.value = clarity
      const channels = []
      for (const ink of inks) {
        core.image.value = ink
        renderer.render(scene, camera)
        const pixels = await renderer.readRenderTargetPixelsAsync(target, 0, 0, side, side) as Uint16Array
        channels.push(Float32Array.from({length: side ** 2}, (_, i) => DataUtils.fromHalfFloat(pixels[4 * i])))
      }
      const [black, red] = channels
      return Uint8Array.from(red, (value, i) => {
        const difference = value - black[i]
        if (!Number.isFinite(difference)) {
          throw new TypeError('Non-finite portal color.')
        }
        return Number(clarity === 0 ? difference !== 0 : difference > 0.2)
      })
    }
    const results = []
    for (const surfacing of [1, 0]) {
      uniforms.surfacing.value = surfacing
      const others: Array<Uint8Array> = []
      for (const [index, motif] of avatarTransitions.entries()) {
        uniforms.transition.value = index
        const hidden = await coverage(0)
        const held = await coverage(1)
        if (hidden.some(Boolean) || !held.every(Boolean)) {
          throw new Error(`${motif}: an avatar leaks through at rest or is missing when held.`)
        }
        const halfway = await coverage(0.5)
        const shown = halfway.reduce((a, b) => a + b) / halfway.length
        if (shown < 0.08 || shown > 0.92) {
          throw new Error(`${motif}: the middle of the transition doesn’t show both the picture and the vortex.`)
        }
        for (const [i, other] of others.entries()) {
          const different = halfway.reduce((sum, pixel, at) => sum + Number(pixel !== other[at]), 0) / halfway.length
          if (different < 0.08) {
            throw new Error(`${motif} and ${avatarTransitions[i]} reveal the same part of the picture.`)
          }
        }
        others.push(halfway)
        results.push({
          motif,
          surfacing,
          shown,
        })
      }
    }
    return results
  } finally {
    renderer.setRenderTarget(null)
    for (const ink of inks) {
      ink.dispose()
    }
    core.dispose()
    target.dispose()
    await renderer.dispose()
  }
}
