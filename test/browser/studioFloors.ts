import {float, positionWorld, select, vec3} from 'three/tsl'
import {AmbientLight, DataUtils, DirectionalLight, HalfFloatType, Mesh, MeshBasicNodeMaterial, OrthographicCamera, PlaneGeometry, RenderTarget, Scene, Vector3, WebGPURenderer} from 'three/webgpu'

import CorkFloorMaterial from '../../src/lib/materials/floors/CorkFloorMaterial.ts'
import CottoFloorMaterial from '../../src/lib/materials/floors/CottoFloorMaterial.ts'
import EncausticFloorMaterial from '../../src/lib/materials/floors/EncausticFloorMaterial.ts'
import {floorFootprint, floorJoint, herringboneGrid, hexGrid} from '../../src/lib/materials/floors/grid.ts'
import HerringboneFloorMaterial from '../../src/lib/materials/floors/HerringboneFloorMaterial.ts'
import ZelligeFloorMaterial from '../../src/lib/materials/floors/ZelligeFloorMaterial.ts'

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
    const create = {
      herringbone: (reflections: boolean) => new HerringboneFloorMaterial(reflections),
      cotto: (reflections: boolean) => new CottoFloorMaterial(reflections),
      encaustic: (reflections: boolean) => new EncausticFloorMaterial([-2, -2], reflections),
      zellige: (reflections: boolean) => new ZelligeFloorMaterial([-2, -2], reflections),
      cork: (reflections: boolean) => new CorkFloorMaterial([-2, -2], reflections),
    }
    for (const [id, make] of Object.entries(create)) {
      for (const reflections of [false, true]) {
        const material = make(reflections)
        const single = new Mesh(whole, material)
        const left = new Mesh(half, material)
        const right = new Mesh(half, material)
        left.position.x = -1
        right.position.x = 1
        try {
          scene.add(single)
          const pixels = await read()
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
          material.dispose()
        }
      }
    }
    // Test the actual hexagonal joint field at the middle of each of the three edge orientations. A rotated hexagon metric leaves triangular holes and misses all three.
    const seam = new MeshBasicNodeMaterial
    const {edge} = hexGrid(positionWorld.xz, 0.24)
    const joint = floorJoint(edge, floorFootprint(), 0.0035)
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
    // Check the actual board ownership at unit-square centers on both sides of zero. Four consecutive squares belong to one horizontal block, then four to a vertical block.
    const layout = new MeshBasicNodeMaterial
    const {horizontal} = herringboneGrid(positionWorld.xz, 0.13)
    layout.colorNode = vec3(select(horizontal, float(1), float(0)))
    const boardMesh = new Mesh(whole, layout)
    scene.add(boardMesh)
    camera.left = -1.1
    camera.right = 1.1
    camera.top = 1.1
    camera.bottom = -1.1
    camera.updateProjectionMatrix()
    const boardPixels = await read()
    let checked = 0
    for (let i = -7; i <= 7; i++) {
      for (let j = -7; j <= 7; j++) {
        const point = new Vector3((i + 0.5) * 0.13, 0, (j + 0.5) * 0.13)
        point.project(camera)
        const x = Math.floor((point.x + 1) * resolution / 2)
        const y = Math.floor((1 - point.y) * resolution / 2)
        const isHorizontal = boardPixels[(y * resolution + x) * 4] > 0.5
        const diagonal = ((i + j) % 8 + 8) % 8
        const expected = diagonal < 4
        assert(isHorizontal === expected, `Parquet has the wrong block at ${i}, ${j}.`)
        checked++
      }
    }
    scene.remove(boardMesh)
    layout.dispose()
    await device.queue.onSubmittedWorkDone()
    assert(errors.length === 0, errors.join('\n'))
    return {
      results,
      joints,
      parquetCells: checked,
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

function assert(value: unknown, message: string): asserts value {
  if (!value) {
    throw new Error(message)
  }
}
