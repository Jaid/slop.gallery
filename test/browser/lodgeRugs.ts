import type {Texture} from 'three/webgpu'

import {AmbientLight, HalfFloatType, Mesh, OrthographicCamera, RenderTarget, Scene, TextureNode, WebGPURenderer} from 'three/webgpu'

import {IndoorLightsNode} from '../../src/lib/materials/lights/index.ts'
import loadRug from '../../src/rooms/lodge/rug/loadRug.ts'
import {lodgeRugIds} from '../../src/rooms/lodge/rug/parameter.ts'

/** All five studies use the room’s lights and own only their own textures. */
export default async function verifyRugs() {
  const camera = new OrthographicCamera(-2, 2, 1.5, -1.5, 0.1, 6)
  camera.position.y = 3
  camera.up.set(0, 0, -1)
  camera.lookAt(0, 0, 0)
  const renderer = new WebGPURenderer({canvas: document.createElement('canvas')})
  const target = new RenderTarget(1024, 768, {type: HalfFloatType})
  const scene = new Scene
  scene.add(new AmbientLight(0xFF_FF_FF, Math.PI))
  const results = []
  try {
    await renderer.init()
    renderer.setRenderTarget(target)
    for (const id of lodgeRugIds) {
      const study = await loadRug(id)
      const mesh = new Mesh(study.geometry(), study.material())
      scene.add(mesh)
      const {geometry, material} = mesh
      const owned = new Set<Texture>
      try {
        if (!(material.lightsNode instanceof IndoorLightsNode) || !material.colorNode || !material.normalNode) {
          throw new Error(`${id}: missing indoor surface nodes.`)
        }
        material.colorNode.traverse(node => {
          if (node instanceof TextureNode) {
            owned.add(node.value)
          }
        })
        for (const map of owned) {
          map.addEventListener('dispose', () => owned.delete(map))
        }
        renderer.render(scene, camera)
        const raw = await renderer.readRenderTargetPixelsAsync(target, 0, 0, target.width, target.height) as Uint16Array
        const pixels = new Float16Array(raw.buffer, raw.byteOffset, raw.length)
        if (!pixels.every(value => Number.isFinite(value) && value >= 0) || !pixels.some((value, i) => i % 4 !== 3 && value > 0.25)) {
          throw new Error(`${id}: invalid or blank render.`)
        }
        if (id === 'repair') {
          checkRepair(pixels)
        }
        results.push({
          id,
          textures: owned.size,
        })
      } finally {
        scene.remove(mesh)
        material.dispose()
        geometry.dispose()
      }
      if (owned.size) {
        throw new Error(`${id}: ${owned.size} leaked textures.`)
      }
    }
    return results
  } finally {
    target.dispose()
    await renderer.dispose()
  }
}

/** Inspect the actual shader, not a second implementation of its distance fields. */
function checkRepair(pixels: Float16Array) {
  // 4 × 3 m overhead, 256 pixels per meter. Sample well inside the cream and charcoal, clear of the filtered edges.
  const at = (x: number, z: number) => pixels.subarray(4 * (Math.floor(512 + x * 256) + 1024 * Math.floor(384 + z * 256)))
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      if (at(sx * 1.6375, sz * 1.1375)[1] < 0.3) {
        throw new Error('Missing cream center at the miter.')
      }
      // Fifteen complete teeth and fourteen clear gaps along each diagonal, 3 cm outside the lozenge.
      for (let i = 1; i < 30; i++) {
        const x = 1.18 * i / 30 + 0.015
        const z = 0.68 * (1 - i / 30) + 0.026
        const charcoal = at(sx * x, sz * z)[0] < 0.1
        if (charcoal !== (i % 2 === 1)) {
          throw new Error(`Broken comb at ${x}, ${z}.`)
        }
      }
    }
  }
}
