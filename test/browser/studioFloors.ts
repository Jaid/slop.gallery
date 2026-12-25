import {metalness, mrt, output, positionWorld, roughness, vec2, vec3} from 'three/tsl'
import {AmbientLight, DataUtils, DirectionalLight, HalfFloatType, Mesh, MeshBasicNodeMaterial, OrthographicCamera, PlaneGeometry, RenderTarget, Scene, Vector3, WebGPURenderer} from 'three/webgpu'

import {floorJoint, hexGrid} from '../../src/lib/materials/floors/grout.ts'
import {floorPlane} from '../../src/lib/materials/floors/layout.ts'
import {studioFloorStudies, studioParquets} from '../../src/rooms/studio/floorStudies.ts'

const resolution = 256

/** Render the actual shaders in both graphics modes, across negative coordinates and across a mesh boundary. */
export default async function verifyStudioFloors() {
  const renderer = new WebGPURenderer({canvas: document.createElement('canvas')})
  const target = new RenderTarget(resolution, resolution, {type: HalfFloatType})
  const whole = new PlaneGeometry(4, 4)
  const half = new PlaneGeometry(2, 4)
  whole.rotateX(-Math.PI / 2)
  half.rotateX(-Math.PI / 2)
  const scene = new Scene
  const light = new DirectionalLight(0xFF_FF_FF, 1.5)
  light.position.set(2, 5, 1)
  scene.add(new AmbientLight(0xFF_FF_FF, 0.8), light)
  const camera = new OrthographicCamera(-2, 2, 2, -2, 0.1, 20)
  camera.position.set(0, 8, 0)
  camera.up.set(0, 0, -1)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  const errors: Array<string> = []
  const results: Array<{
    contrast: number
    id: string
    reflections: boolean
    splitError: number
  }> = []
  try {
    await renderer.init()
    const {device} = renderer.backend as typeof renderer.backend & {device: GPUDevice}
    device.addEventListener('uncapturederror', event => errors.push(event.error.message))
    renderer.setRenderTarget(target)
    renderer.setClearColor(0, 0)
    const read = async () => {
      renderer.render(scene, camera)
      const raw = await renderer.readRenderTargetPixelsAsync(target, 0, 0, resolution, resolution) as Uint16Array
      return Float32Array.from(raw, value => DataUtils.fromHalfFloat(value))
    }
    for (const [id, study] of Object.entries({
      ...studioFloorStudies,
      ...studioParquets,
    })) {
      const make = await study.load()
      for (const reflections of [false, true]) {
        const finish = make({
          anisotropy: 8,
          center: [0, 0],
          size: [4, 4],
          reflections,
        })
        const {material} = finish
        const single = new Mesh(whole, material)
        const left = new Mesh(half, material)
        const right = new Mesh(half, material)
        left.position.x = -1
        right.position.x = 1
        try {
          scene.add(single)
          const pixels = await read()
          if (reflections && (id === 'copperplate' || id === 'treadplate')) {
            await verifyMetalMirror(renderer, scene, camera)
          }
          scene.remove(single)
          scene.add(left, right)
          const split = await read()
          scene.remove(left, right)
          let sum = 0
          let sumSquared = 0
          let error = 0
          let energy = 0
          let count = 0
          for (let y = 2; y < resolution - 2; y++) {
            for (let x = 2; x < resolution - 2; x++) {
              // Derivatives at the split can use a different neighboring primitive.
              if (Math.abs(x - resolution / 2) < 3) {
                continue
              }
              const i = (y * resolution + x) * 4
              const channels = pixels.subarray(i, i + 4)
              assert(channels.every(value => Number.isFinite(value) && value >= 0) && channels[3] > 0.99, `${id}: invalid or missing pixels`)
              const luminance = channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722
              assert(luminance > 0.001, `${id}: black pixels`)
              sum += luminance
              sumSquared += luminance * luminance
              for (let channel = 0; channel < 3; channel++) {
                error += Math.abs(pixels[i + channel] - split[i + channel])
                energy += pixels[i + channel]
              }
              count++
            }
          }
          const contrast = Math.sqrt(Math.max(0, sumSquared / count - (sum / count) ** 2))
          const splitError = error / energy
          assert(contrast > 0.005, `${id}: the surface is unexpectedly uniform (${contrast})`)
          assert(splitError < 0.01, `${id}: splitting the world-space surface changed its shading (${splitError})`)
          results.push({
            id,
            reflections,
            contrast,
            splitError,
          })
        } finally {
          scene.remove(single, left, right)
          finish.dispose()
        }
      }
    }
    // Test the actual hexagonal joint field at the middle of each of the three edge orientations. A rotated hexagon metric leaves triangular holes and misses all three.
    const seam = new MeshBasicNodeMaterial
    const {edge} = hexGrid(positionWorld.xz, 0.24)
    const joint = floorJoint(edge, floorPlane([0, 0]).pixel, 0.0035)
    seam.colorNode = vec3(joint)
    const mesh = new Mesh(whole, seam)
    scene.add(mesh)
    camera.left = -0.3
    camera.right = 0.3
    camera.top = 0.3
    camera.bottom = -0.3
    camera.updateProjectionMatrix()
    const pixels = await read()
    const sample = (x: number, z: number) => {
      const projected = new Vector3(x, 0, z)
      projected.project(camera)
      const px = Math.floor((projected.x + 1) * resolution / 2)
      const py = Math.floor((1 - projected.y) * resolution / 2)
      return pixels[(py * resolution + px) * 4]
    }
    const joints = [[0, 1], [Math.sqrt(3) / 2, 0.5], [Math.sqrt(3) / 2, -0.5]].map(([x, z]) => ({
      on: sample(x * 0.12, z * 0.12),
      inside: sample(x * 0.1, z * 0.1),
    }))
    for (const {on, inside} of joints) {
      assert(on > 0.5 && inside < 0.1, `Hexagonal joint missing or misplaced: ${JSON.stringify(joints)}`)
    }
    scene.remove(mesh)
    seam.dispose()
    await device.queue.onSubmittedWorkDone()
    assert(errors.length === 0, errors.join('\n'))
    return {
      results,
      joints,
      errors,
    }
  } finally {
    renderer.setRenderTarget(null)
    whole.dispose()
    half.dispose()
    target.dispose()
    await renderer.dispose()
  }
}

/** Read both the physical material and the weight consumed by Heavy’s SSR pass from the same fragments. A zero weight must not turn the metal itself into a dielectric. */
async function verifyMetalMirror(renderer: WebGPURenderer, scene: Scene, camera: OrthographicCamera) {
  const previous = renderer.getRenderTarget()
  const previousMrt = renderer.getMRT()
  const size = 64
  const target = new RenderTarget(size, size, {
    count: 3,
    type: HalfFloatType,
  })
  target.textures[0].name = 'output'
  target.textures[1].name = 'metalrough'
  target.textures[2].name = 'physical'
  const properties = vec2(metalness, roughness)
  try {
    renderer.setRenderTarget(target)
    renderer.setMRT(mrt({
      output,
      metalrough: properties,
      physical: properties,
    }))
    renderer.render(scene, camera)
    const [ssr, physical] = await Promise.all([1, 2].map(async index => await renderer.readRenderTargetPixelsAsync(target, 0, 0, size, size, index) as Uint16Array))
    let peak = 0
    for (let i = 0; i < ssr.length; i += 4) {
      peak = Math.max(peak, DataUtils.fromHalfFloat(physical[i]))
      assert(ssr[i] === 0 && ssr[i + 1] === physical[i + 1], 'A mirrored floor must write zero SSR weight and retain its roughness.')
    }
    assert(peak > 0.4, 'The reflective floor lost its physical metalness.')
  } finally {
    renderer.setMRT(previousMrt)
    renderer.setRenderTarget(previous)
    target.dispose()
  }
}
function assert(value: unknown, message: string): asserts value {
  if (!value) {
    throw new Error(message)
  }
}
