import {mean} from 'es-toolkit'
import {radiansToDegrees} from 'math'
import {AmbientLight, DataTexture, DirectionalLight, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Mesh, OrthographicCamera, PlaneGeometry, RenderTarget, Scene, SRGBColorSpace, Vector3, WebGPURenderer} from 'three/webgpu'

import {canvasMaterials} from '../../src/canvas_materials/index.ts'

/** A print with dark ink, ice blue, warm ochre and snow white swatches. Real shaders have to preserve their order at stitch distance and from across the room, including with a very oblique pixel footprint. */
export default async function verifyCanvasMaterials() {
  const finishes = ['repousse', 'marquetry', 'verdigris', 'snow-crust'] as const
  const chips = [[12, 12, 12], [143, 196, 220], [235, 178, 35], [240, 240, 240]]
  const texels = chips.flatMap(rgb => Array.from({length: 16}, () => [...rgb, 255]))
  const map = new DataTexture(Uint8Array.from(texels.flat()), texels.length, 1)
  map.colorSpace = SRGBColorSpace
  map.minFilter = LinearMipmapLinearFilter
  map.magFilter = LinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  const size = {
    width: 0.6,
    height: 0.3,
  }
  const geometry = new PlaneGeometry(size.width, size.height)
  const camera = new OrthographicCamera(-0.3, 0.3, 0.15, -0.15, 0.1, 10)
  const scene = new Scene
  const key = new DirectionalLight(0xFF_FF_FF, 2)
  // Within the reflection cone of the ice plates, which lie nearly flat on the print.
  key.position.set(1, 1, 3)
  scene.add(key, new AmbientLight(0xFF_FF_FF, 1.4))
  const renderer = new WebGPURenderer({canvas: document.createElement('canvas')})
  const target = new RenderTarget(512, 256, {type: HalfFloatType})
  const errors: Array<string> = []
  let draws = 0
  try {
    await renderer.init()
    const {device} = renderer.backend as typeof renderer.backend & {device: GPUDevice}
    device.addEventListener('uncapturederror', event => errors.push(event.error.message))
    renderer.setClearColor(0, 0)
    const draw = async () => {
      renderer.render(scene, camera)
      draws++
      const raw = await renderer.readRenderTargetPixelsAsync(target, 0, 0, target.width, target.height) as Uint16Array
      return new Float16Array(raw.buffer, raw.byteOffset, raw.length)
    }
    for (const id of finishes) {
      const material = canvasMaterials[id].createMaterial(map, size)
      const mesh = new Mesh(geometry, material)
      scene.add(mesh)
      try {
        for (const columns of [512, 64]) {
          target.setSize(columns, columns / 2)
          renderer.setRenderTarget(target)
          for (const angle of [0, -Math.PI / 3, Math.PI / 3]) {
            camera.position.set(3 * Math.sin(angle), 0, 3 * Math.cos(angle))
            camera.lookAt(0, 0, 0)
            const pixels = await draw()
            const label = `${id}, ${columns} columns at ${Math.round(radiansToDegrees(angle))}°`
            if (!pixels.every(value => Number.isFinite(value) && value >= 0)) {
              throw new Error(`${label}: invalid radiance.`)
            }
            // Sample the middle of a swatch, away from its edges even for oblique, coarse pixels.
            const swatch = (index: number, data = pixels) => {
              const columnAt = (fraction: number) => {
                const x = ((index + fraction) / chips.length - 0.5) * size.width
                const point = new Vector3(x, 0, 0)
                return Math.floor((point.project(camera).x * 0.5 + 0.5) * columns)
              }
              const left = columnAt(0.25)
              const right = columnAt(0.75)
              const levels: Array<number> = []
              for (let row = target.height / 4; row < target.height * 3 / 4; row++) {
                for (let column = left; column < right; column++) {
                  const pixel = (row * columns + column) * 4
                  if (data[pixel + 3] < 0.99) {
                    throw new Error(`${label}: missing print on swatch ${index}.`)
                  }
                  levels.push((data[pixel] + data[pixel + 1] + data[pixel + 2]) / 3)
                }
              }
              return levels
            }
            const dark = mean(swatch(0))
            const light = mean(swatch(3))
            if (light - dark < 0.04) {
              throw new Error(`${label}: lost the picture’s contrast (${dark} → ${light}).`)
            }
            if (angle !== 0 || columns !== 512) {
              continue
            }
            const blue = swatch(1)
            if (Math.max(...blue) - Math.min(...blue) < 0.005) {
              throw new Error(`${label}: the finish left no surface detail on solid blue.`)
            }
            if (id !== 'snow-crust') {
              continue
            }
            // Light the same pixels from the opposite side at the same incidence. Flat ink stays lit alike; glints on the relief should move, unlike white dots baked into the print.
            key.position.x *= -1
            const opposite = await draw()
            key.position.x *= -1
            const response = chips.map((_, index) => {
              const before = swatch(index)
              return Math.max(...swatch(index, opposite).map((level, i) => Math.abs(level - before[i])))
            })
            const [black, ice, ochre, white] = response
            if (!response.every(Number.isFinite) || Math.min(ice, white) < 0.25 || Math.max(black, ochre) > 0.04) {
              throw new Error(`${label}: the ice blue and white should flash while black and ochre stay matte (changes: ${response.join(', ')}).`)
            }
          }
        }
      } finally {
        scene.remove(mesh)
        material.dispose()
      }
    }
    await device.queue.onSubmittedWorkDone()
    if (errors.length) {
      throw new Error(errors.join('\n'))
    }
    return {
      draws,
      finishes,
    }
  } finally {
    renderer.setRenderTarget(null)
    target.dispose()
    geometry.dispose()
    map.dispose()
    await renderer.dispose()
  }
}
