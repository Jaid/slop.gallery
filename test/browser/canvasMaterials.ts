import {AmbientLight, DataTexture, DirectionalLight, HalfFloatType, Mesh, OrthographicCamera, PlaneGeometry, RenderTarget, Scene, WebGPURenderer} from 'three/webgpu'

import {canvasMaterials} from '../../src/canvas_materials/index.ts'

const finishes = ['agamograph', 'cyanotype', 'marquetry', 'needlepoint', 'repousse'] as const
const side = 128

/** Detached HDR swatches. Each finish must retain the dark and light halves of the picture, with its features both resolved and subpixel. */
export default async function verifyCanvasMaterials() {
  const renderer = new WebGPURenderer({canvas: document.createElement('canvas')})
  const target = new RenderTarget(side, side, {type: HalfFloatType})
  const map = new DataTexture(new Uint8Array([5, 6, 9, 255, 65, 195, 32, 255]), 2, 1)
  map.needsUpdate = true
  const lamp = new DirectionalLight(undefined, 2)
  lamp.position.set(0, 1, 2)
  const scene = new Scene
  scene.add(lamp, new AmbientLight(undefined, 0.6))
  try {
    await renderer.init()
    renderer.setRenderTarget(target)
    renderer.setClearColor(0, 0)
    for (const id of finishes) {
      for (const height of [0.12, 4]) {
        const width = 1.5 * height
        const geometry = new PlaneGeometry(width, height)
        const material = canvasMaterials[id].createMaterial(map, {
          width,
          height,
        })
        const panel = new Mesh(geometry, material)
        scene.add(panel)
        try {
          const span = 0.32 * height
          const camera = new OrthographicCamera(-span, span, span, -span, 0.01, 100)
          for (const yaw of [-1, 0, 1]) {
            camera.position.set(Math.sin(yaw), 0, Math.cos(yaw)).multiplyScalar(5 * height)
            camera.lookAt(0, 0, 0)
            renderer.render(scene, camera)
            const buffer = await renderer.readRenderTargetPixelsAsync(target, 0, 0, side, side) as Uint16Array
            const pixels = new Float16Array(buffer.buffer, buffer.byteOffset, buffer.length)
            const label = `${id}, ${height} m, ${yaw} rad`
            if (!pixels.every((v, i) => Number.isFinite(v) && (i % 4 !== 3 || v === 1))) {
              throw new Error(`${label}: invalid or missing pixels.`)
            }
            // Avoid the image edge in the middle, where a stitch, a chase shoulder or a face of a fold may borrow a neighboring color.
            let dark = 0
            let light = 0
            let green = 0
            for (let i = 0; i < pixels.length; i += 4) {
              const x = i / 4 % side
              const sum = pixels[i] + pixels[i + 1] + pixels[i + 2]
              if (x < side / 4) {
                dark += sum
              } else if (x >= 3 * side / 4) {
                light += sum
                green += pixels[i + 1] - pixels[i]
              }
            }
            if (!(dark > 0 && light > 1.5 * dark)) {
              throw new Error(`${label}: the finish lost the picture’s contrast.`)
            }
            if (id === 'agamograph' && yaw !== 0 && green * yaw <= 0) {
              throw new Error(`${label}: expected warm key ink from the left and the original green from the right.`)
            }
          }
        } finally {
          scene.remove(panel)
          material.dispose()
          geometry.dispose()
        }
      }
    }
    return {finishes}
  } finally {
    renderer.setRenderTarget(null)
    map.dispose()
    target.dispose()
    lamp.dispose()
    await renderer.dispose()
  }
}
