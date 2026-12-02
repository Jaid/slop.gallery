import {AmbientLight, CanvasTexture, DirectionalLight, HalfFloatType, Mesh, OrthographicCamera, PlaneGeometry, RenderTarget, Scene, SRGBColorSpace, WebGPURenderer} from 'three/webgpu'

import {canvasMaterials} from '../../src/canvas_materials/index.ts'
import {orbCanvasMaterialIds} from '../../src/canvas_materials/lib/canvasMaterialIds.ts'

/** A two-tone proof. Both the dark and light patches should still read as such through every finish. On unbroken ink we can see whether the finish itself has any structure, without depending on golden images or the room lights. */
export default async function verifyOrbCanvases() {
  const paper = document.createElement('canvas')
  paper.width = 256
  paper.height = 128
  const ink = paper.getContext('2d')!
  ink.fillStyle = '#303d49'
  ink.fillRect(0, 0, 128, 128)
  ink.fillStyle = '#decba3'
  ink.fillRect(128, 0, 128, 128)
  const map = new CanvasTexture(paper)
  map.colorSpace = SRGBColorSpace
  const renderer = new WebGPURenderer({canvas: document.createElement('canvas')})
  const resolution = 256
  const target = new RenderTarget(resolution, resolution, {type: HalfFloatType})
  const scene = new Scene
  const lamp = new DirectionalLight(0xFF_F5_E4, 2)
  lamp.position.set(-2, 1, 1.5)
  scene.add(lamp, new AmbientLight(0xFF_FF_FF, 0.9))
  const errors: Array<string> = []
  const results = []
  try {
    await renderer.init()
    const {device} = renderer.backend as typeof renderer.backend & {device: GPUDevice}
    device.addEventListener('uncapturederror', event => errors.push(event.error.message))
    renderer.setClearColor(0, 0)
    renderer.setRenderTarget(target)
    for (const [width, height, angle] of [[0.38, 0.5, 0], [1.8, 0.86, 0.98]]) {
      const geometry = new PlaneGeometry(width, height)
      const side = width / 2 * Math.cos(angle)
      const camera = new OrthographicCamera(-side, side, height / 2, -height / 2, 0.1, 12)
      camera.position.z = 3
      const proofs: Array<Float16Array> = []
      try {
        for (const id of orbCanvasMaterialIds) {
          const material = canvasMaterials[id].createMaterial(map, {
            width,
            height,
          })
          const mesh = new Mesh(geometry, material)
          mesh.rotation.y = angle
          scene.add(mesh)
          try {
            renderer.render(scene, camera)
            const bytes = await renderer.readRenderTargetPixelsAsync(target, 0, 0, resolution, resolution)
            const pixels = new Float16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2)
            let dark = 0
            let light = 0
            let squares = 0
            const differences = proofs.map(() => 0)
            for (let i = 0; i < pixels.length; i += 4) {
              const [r, g, b, a] = pixels.subarray(i, i + 4)
              if (!(Number.isFinite(r + g + b) && Math.min(r, g, b) >= 0 && a === 1)) {
                throw new Error(`${id}: invalid or missing pixel ${i / 4}.`)
              }
              const x = i / 4 % resolution
              const tone = 0.2126 * r + 0.7152 * g + 0.0722 * b
              if (x < resolution / 4) {
                dark += tone
                squares += tone ** 2
              } else if (x >= resolution * 0.75) {
                light += tone
              }
              for (const [index, proof] of proofs.entries()) {
                differences[index] += Math.abs(proof[i] - r) + Math.abs(proof[i + 1] - g) + Math.abs(proof[i + 2] - b)
              }
            }
            const samples = resolution ** 2 / 4
            const contrast = Math.sqrt(Math.max(0, squares / samples - (dark / samples) ** 2))
            if (!(light / samples > dark / samples + 0.15 && (angle !== 0 || contrast > 0.001) && differences.every(sum => sum / (resolution ** 2 * 3) > 0.001))) {
              throw new Error(`${id} on ${width} × ${height}: light − dark ${(light - dark) / samples}, solid ink contrast ${contrast}, differences ${differences.map(sum => sum / (resolution ** 2 * 3)).join(', ')}.`)
            }
            proofs.push(pixels)
            results.push({
              id,
              width,
              contrast,
            })
          } finally {
            scene.remove(mesh)
            material.dispose()
          }
        }
      } finally {
        geometry.dispose()
      }
    }
    if (errors.length) {
      throw new Error(errors.join('\n'))
    }
    return results
  } finally {
    renderer.setRenderTarget(null)
    target.dispose()
    map.dispose()
    await renderer.dispose()
  }
}
