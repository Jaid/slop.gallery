import {AmbientLight, DataTexture, DirectionalLight, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Mesh, OrthographicCamera, PlaneGeometry, RenderTarget, Scene, SRGBColorSpace, Vector3, WebGPURenderer} from 'three/webgpu'

import {canvasMaterials} from '../../src/canvas_materials/index.ts'

/** A print with three broad swatches. Real shaders have to preserve their order at stitch distance and from across the room, including with a very oblique pixel footprint. */
export default async function verifyCanvasMaterials() {
  const finishes = ['cyanotype', 'cross-stitch', 'repousse', 'marquetry', 'scalata'] as const
  const chips = [[12, 12, 12], [35, 83, 208], [240, 240, 240]]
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
  key.position.set(1, 2, 1)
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
    for (const id of finishes) {
      const material = canvasMaterials[id].createMaterial(map, size)
      const mesh = new Mesh(geometry, material)
      scene.add(mesh)
      let closeRange = 0
      try {
        for (const columns of [512, 64]) {
          target.setSize(columns, columns / 2)
          renderer.setRenderTarget(target)
          for (const angle of [0, -Math.PI / 3, Math.PI / 3]) {
            camera.position.set(3 * Math.sin(angle), 0, 3 * Math.cos(angle))
            camera.lookAt(0, 0, 0)
            renderer.render(scene, camera)
            const raw = await renderer.readRenderTargetPixelsAsync(target, 0, 0, target.width, target.height) as Uint16Array
            const pixels = new Float16Array(raw.buffer, raw.byteOffset, raw.length)
            const label = `${id}, ${columns} columns at ${Math.round(angle * 180 / Math.PI)}°`
            if (!pixels.every(value => Number.isFinite(value) && value >= 0)) {
              throw new Error(`${label}: invalid radiance.`)
            }
            // Mean RGB through the middle half of the sheet at one of its local x positions, away from swatch boundaries. The dark and light ends must still face the right way.
            const sample = (x: number) => {
              const point = new Vector3(x, 0, 0)
              const column = Math.floor((point.project(camera).x * 0.5 + 0.5) * columns)
              const sum = [0, 0, 0]
              let min = Infinity
              let max = -Infinity
              for (let row = target.height / 4; row < target.height * 3 / 4; row++) {
                const pixel = (row * columns + column) * 4
                if (pixels[pixel + 3] < 0.99) {
                  throw new Error(`${label}: missing print at ${x}.`)
                }
                const level = pixels[pixel] + pixels[pixel + 1] + pixels[pixel + 2]
                min = Math.min(min, level)
                max = Math.max(max, level)
                for (const channel of [0, 1, 2]) {
                  sum[channel] += pixels[pixel + channel] / (target.height / 2)
                }
              }
              return {
                rgb: sum,
                range: max - min,
              }
            }
            const [dark] = sample(-0.22).rgb
            const [light] = sample(0.22).rgb
            if (light - dark < 0.04) {
              throw new Error(`${label}: lost the picture’s contrast (${dark} → ${light}).`)
            }
            const {rgb: [r, , b], range} = sample(0)
            if (angle === 0 && columns === 512 && ['cross-stitch', 'marquetry', 'repousse'].includes(id)) {
              if (range < 0.015) {
                throw new Error(`${label}: the finish left no surface detail on solid blue.`)
              }
              closeRange = range
            }
            if (id === 'cross-stitch' && angle === 0 && columns === 64 && range > closeRange / 2) {
              throw new Error(`${label}: stitch relief did not settle to its area average.`)
            }
            if (id === 'cyanotype' && (b < 2 * r || columns === 512 && angle === 0 && sample(-0.297).rgb[0] < light / 2)) {
              throw new Error(`${label}: expected blue pigment inside a bare paper margin.`)
            }
            if (id === 'scalata' && (angle < 0 && r <= b || angle > 0 && b <= r)) {
              throw new Error(`${label}: expected the blue swatch only on the color faces, red chalk from the other side.`)
            }
            draws++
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
