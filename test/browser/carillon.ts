import {OrthographicCamera, RenderTarget, Scene, Vector3, WebGPURenderer} from 'three/webgpu'

import CarillonEffect from '../../src/party_effects/carillon/CarillonEffect.ts'
import {bells, bellSeat, cadence} from '../../src/party_effects/carillon/score.ts'
import {offsetPosition, partySite} from '../../src/party_effects/lib/partySite.ts'

const width = 512
const height = 384
const chord = cadence + 0.2

/** Check the animated shader against the places where the notes sound and the bounds the film camera uses, including a turned, floor-level spawn. No audio or live scene required. */
export default async function verifyCarillon() {
  const renderer = new WebGPURenderer({canvas: document.createElement('canvas')})
  const target = new RenderTarget(width, height)
  const effect = new CarillonEffect
  const results = []
  try {
    await renderer.init()
    renderer.setClearColor(0, 0)
    renderer.setRenderTarget(target)
    for (const floor of [-1.8, 0]) {
      const site = partySite({
        position: [4, 2, -3],
        rotation: 1.2,
      }, 2 + floor)
      const scene = new Scene
      const show = effect.stage(site)
      try {
        scene.add(show.root)
        const camera = new OrthographicCamera(-3, 3, 2.25, -2.25, 0.1, 24)
        const aim = new Vector3(...site.center)
        aim.y += Math.max(0, floor + 1)
        camera.position.copy(aim).addScaledVector(new Vector3(...site.normal), 8)
        camera.lookAt(aim)
        camera.updateMatrixWorld()
        const point = new Vector3
        const project = (world: [number, number, number]) => {
          const {x, y} = point.fromArray(world).project(camera)
          return [(x + 1) * width / 2, (1 - y) * height / 2]
        }
        for (const since of [-1, 0, chord, effect.duration - 0.22, effect.duration + 0.01]) {
          show.update(since)
          renderer.info.reset()
          renderer.render(scene, camera)
          assert(renderer.info.render.drawCalls === 1, `Expected one draw, got ${renderer.info.render.drawCalls}.`)
          const pixels = await renderer.readRenderTargetPixelsAsync(target, 0, 0, width, height) as Uint8Array
          const alpha = (x: number, y: number) => pixels[(y * width + x) * 4 + 3]
          const extent = effect.extent(floor, since).map(p => project(offsetPosition(site, p)))
          const [xs, ys] = [0, 1].map(axis => extent.map(p => p[axis]))
          const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
          let lit = 0
          for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
              if (!alpha(x, y)) {
                continue
              }
              lit++
              assert(x + 1 >= left && x <= right && y + 1 >= top && y <= bottom, `Ink outside the film frame at ${since} s.`)
            }
          }
          const showing = since > 0 && since < effect.duration
          assert(showing ? lit > 0 : lit === 0, `Unexpected visibility at ${since} s.`)
          if (since === chord) {
            for (const bell of bells) {
              // Sample inside the brass shoulder rather than the knot: the ribbon alone would still cover the knot.
              const shoulder = offsetPosition(site, bellSeat(bell, floor))
              shoulder[1] -= bell.size * 0.35
              const [x, y] = project(shoulder).map(Math.floor)
              assert(alpha(x, y) > 240, `Nothing hangs at the seat of the ${bell.frequency} Hz bell.`)
            }
          }
          results.push({
            floor,
            since: Number(since.toFixed(2)),
            lit,
          })
        }
      } finally {
        show.dispose()
      }
    }
  } finally {
    target.dispose()
    await renderer.dispose()
  }
  return results
}

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) {
    throw new Error(message)
  }
}
