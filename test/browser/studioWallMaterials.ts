import {AmbientLight, DataUtils, HalfFloatType, Mesh, OrthographicCamera, PlaneGeometry, PointLight, RenderTarget, Scene, Vector3, WebGPURenderer} from 'three/webgpu'

import FlutedWalnutWallMaterial from '../../src/lib/materials/studioWalls/FlutedWalnutWallMaterial.ts'
import GrassclothWallMaterial from '../../src/lib/materials/studioWalls/GrassclothWallMaterial.ts'
import PatinatedCopperWallMaterial from '../../src/lib/materials/studioWalls/PatinatedCopperWallMaterial.ts'
import RammedEarthWallMaterial from '../../src/lib/materials/studioWalls/RammedEarthWallMaterial.ts'
import ZelligeWallMaterial from '../../src/lib/materials/studioWalls/ZelligeWallMaterial.ts'

/** Real WebGPU readback on four walls and the ceiling, front-on and obliquely, at two scales and at negative world coordinates. */
export default async function verifyStudioWallMaterials() {
  const renderer = new WebGPURenderer({canvas: document.createElement('canvas')})
  const target = new RenderTarget(192, 192, {type: HalfFloatType})
  const geometry = new PlaneGeometry(8, 8)
  // The shaders must not need UVs: the Studio’s walls and ceiling have different geometry.
  geometry.deleteAttribute('uv')
  const constructors = {
    zellige: ZelligeWallMaterial,
    grasscloth: GrassclothWallMaterial,
    walnut: FlutedWalnutWallMaterial,
    earth: RammedEarthWallMaterial,
    copper: PatinatedCopperWallMaterial,
  }
  const directions = [new Vector3(0, 0, 1), new Vector3(0, 0, -1), new Vector3(1, 0, 0), new Vector3(-1, 0, 0), new Vector3(0, -1, 0)]
  const errors: Array<string> = []
  const results: Record<string, Array<{
    high: number
    low: number
  }>> = {}
  try {
    await renderer.init()
    const {device} = renderer.backend as typeof renderer.backend & {device: GPUDevice}
    device.addEventListener('uncapturederror', event => errors.push(event.error.message))
    renderer.setRenderTarget(target)
    const scene = new Scene
    scene.add(new AmbientLight(0xFF_FF_FF, 1))
    const lamp = new PointLight(0xFF_FF_FF, 28, 0, 1)
    scene.add(lamp)
    const camera = new OrthographicCamera(-1, 1, 1, -1, 0.01, 30)
    for (const [id, Material] of Object.entries(constructors)) {
      const material = new Material
      const mesh = new Mesh(geometry, material)
      mesh.position.set(-1.23, 2.17, -0.27)
      scene.add(mesh)
      const readings = []
      for (const direction of directions) {
        mesh.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), direction)
        camera.up.set(0, direction.y === 0 ? 1 : 0, direction.y === 0 ? 0 : -1)
        const tangent = new Vector3
        tangent.crossVectors(direction, camera.up).normalize()
        lamp.position.copy(mesh.position).addScaledVector(direction, 2).add(new Vector3(0.4, 0.5, 0.3))
        for (const span of [1.2, 0.3]) {
          for (const offset of [0, 5.7]) {
            camera.position.copy(mesh.position).addScaledVector(direction, 4).addScaledVector(tangent, offset)
            camera.lookAt(mesh.position)
            Object.assign(camera, {
              top: span,
              bottom: -span,
              left: -span,
              right: span,
            })
            camera.updateProjectionMatrix()
            renderer.render(scene, camera)
            const raw = await renderer.readRenderTargetPixelsAsync(target, 0, 0, 192, 192) as Uint16Array
            const luminance: Array<number> = []
            for (let i = 0; i < raw.length; i += 4) {
              const [r, g, b, a] = Array.from(raw.subarray(i, i + 4), DataUtils.fromHalfFloat)
              assert([r, g, b, a].every(value => Number.isFinite(value) && value >= 0), `${id}: invalid HDR pixel.`)
              assert(a > 0.99, `${id}: an unexpected hole in the wall.`)
              luminance.push(r * 0.2126 + g * 0.7152 + b * 0.0722)
            }
            luminance.sort((a, b) => a - b)
            const low = luminance[Math.floor(luminance.length * 0.1)]
            const high = luminance[Math.floor(luminance.length * 0.9)]
            assert(high > 0.01 && high - low > 0.005, `${id}: the material is black or has no visible variation.`)
            readings.push({
              low,
              high,
            })
          }
        }
      }
      results[id] = readings
      scene.remove(mesh)
      material.dispose()
    }
    await device.queue.onSubmittedWorkDone()
    assert(errors.length === 0, errors.join('\n'))
    return {
      results,
      errors,
    }
  } finally {
    renderer.setRenderTarget(null)
    geometry.dispose()
    target.dispose()
    await renderer.dispose()
  }
}

function assert(value: unknown, message: string): asserts value {
  if (!value) {
    throw new Error(message)
  }
}
