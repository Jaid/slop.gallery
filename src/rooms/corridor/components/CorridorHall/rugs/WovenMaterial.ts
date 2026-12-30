import type {RugPattern} from './Cartoon.ts'
import type {Texture} from 'three/webgpu'

import renderCanvasTexture from 'canvas-textures/three'
import {attribute, dFdx, dFdy, float, min, mix, normalWorldGeometry, positionWorld, texture, uv, vec2, vec3} from 'three/tsl'
import {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {visibleDetail, worldNormalToView} from '#src/lib/materials/filters.ts'
import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'

import Cartoon from './Cartoon.ts'
import {chartLayout, tileHeight, tileWidth} from './cloth.ts'
import {flecks, interlace} from './thread.ts'

/** One bundle of warp ends. The chart is enlarged to keep even the fine twists mip-filtered. */
function knot(p: Cartoon) {
  // The rolled knot, then a soft cable of two plies below it. The dark,
  // fuzzy edges and broken ends fall away into the color of the floor.
  p.ground(-8, '#826045')
  p.path('M-18 159 L-11 110 M0 159 V80 M19 159 L12 79', null, '#daba8c', 14)
  for (const height of [106, 115, 124, 133]) {
    p.put(0, height, () => {
      p.path('M-34 -11 Q-7 12 35 1', null, '#6d4933', 15)
      p.path('M-31 -11 Q-2 12 32 1', null, '#c89964', 10)
      p.path('M-20 -6 Q-9 5 20 2', null, '#ffdeb0', 5)
    })
  }
  for (let i = 0; i < 13; i++) {
    p.put(0, 81 - 18 * i, () => {
      p.path('M-26 3 Q-15 -15 21 -10 Q31 -2 14 10 Q-10 15 -26 3', '#b38c5d')
      p.path('M-24 0 Q-10 -15 23 -10 Q13 6 -21 6', '#ebcb97')
      p.path('M-20 1 Q-9 -9 16 -9 M-15 3 Q-2 -2 10 -3', null, '#ffeed3', 3)
      p.path('M-17 9 Q-2 3 12 3', null, '#d8aa70', 2)
    })
  }
  for (let i = -3; i <= 3; i++) {
    p.put(i * 6, -142 + i % 3 * 2, () => {
      p.path('M0 22 Q6 4 -3 -12', null, '#e7c89a', 4)
      p.path('M1 22 Q7 4 -1 -12', null, '#f3d9b2', 2)
    })
  }
}
function charts(pattern: RugPattern, anisotropy: number) {
  const {designs, name} = pattern
  const {columns, rows} = chartLayout(pattern)
  const width = tileWidth * 100
  const height = tileHeight * 100
  const atlas = renderCanvasTexture({
    name,
    width: columns * width,
    height: rows * height,
    resolution: 2,
    anisotropy,
    retain: false,
    draw(pen) {
      const p = new Cartoon(pen)
      for (let i = 0; i <= designs; i++) {
        p.put((i % columns + 0.5) * width, (Math.floor(i / columns) + 0.5) * height, () => {
          if (i === designs) {
            knot(p)
          } else {
            pattern.draw(p, i)
          }
        })
      }
    },
  })
  atlas.flipY = false
  return atlas
}

/** Flat-woven wool. All rugs, including their end knots, take one draw. */
export default class WovenMaterial extends MeshPhysicalNodeMaterial {
  private readonly maps: Array<Texture>

  constructor(pattern: RugPattern) {
    super({
      name: pattern.name,
      diffuseRoughness: 1,
      envMapIntensity: 0.1,
      roughness: 0.96,
    })
    const {columns, rows} = chartLayout(pattern)
    const {surfaceAnisotropy} = graphicsProfile
    const atlas = charts(pattern, surfaceAnisotropy)
    const grain = flecks(surfaceAnisotropy)
    const yarn = interlace(surfaceAnisotropy)
    this.maps = [atlas, grain, yarn]
    const loom = attribute('loom', 'vec4')
    const local = uv()
    const point = positionWorld.xz
    // Different pitches across and along the weft: long runs from one skein,
    // shorter runs of wear and individual flecks of the older warp showing through.
    const wear = texture(grain, point.mul(vec2(0.026, 0.017))).sub(0.5)
    const nap = texture(grain, point.mul(vec2(0.21, 0.33))).sub(0.5)
    const streak = texture(grain, point.mul(vec2(0.006, 0.171))).sub(0.5)
    const lint = texture(grain, point.mul(vec2(0.42, 0.95))).sub(0.5)
    const settle = wear.rg.mul(0.0105).add(nap.rg.mul(0.0015))
    const wool = texture(yarn, point.add(settle).div(vec2(0.25, 0.244))).sub(0.5)
    // Pull the design off square with the threading. Gradients are taken on
    // the unperturbed chart so they never jump at a yarn or pattern boundary.
    const pitch = vec2(1 / (columns * tileWidth), 1 / (rows * tileHeight))
    const chart = loom.xy.sub(local.mul(pitch))
    const drag = settle.add(lint.rb.mul(0.004)).add(wool.ba.mul(loom.w.mul(0.042).add(0.0035)))
    const dye = texture(atlas, chart.add(drag.mul(pitch))).grad(dFdx(chart), dFdy(chart)).rgb
    const path = local.x.add(wear.g.mul(0.35)).abs().smoothstep(0.06, 0.67).oneMinus().mul(loom.w.oneMinus())
    const rubbed = wear.a.add(streak.b.mul(0.55)).add(nap.b.mul(0.9)).add(path.mul(0.44)).smoothstep(0.17, 1)
    const fray = lint.a.add(nap.a.mul(0.42)).smoothstep(0.3, 0.63).mul(rubbed)
    const color = mix(dye, vec3(0.4, 0.32, 0.23), rubbed.mul(0.08).add(fray.mul(0.35)))
    const lot = streak.r.mul(0.51).add(wear.b.mul(0.16)).add(lint.g.mul(0.29))
    // Average even the broader interlacings before a grazing pixel sees
    // two or three of them. The thread texture itself filters anisotropically.
    const footprint = point.fwidth()
    const pixel = footprint.x.max(footprint.y)
    const close = visibleDetail(pixel, 0.014)
    const light = wool.b.mul(1.14).mul(close).add(wool.a.mul(0.36)).add(nap.b.mul(0.19)).add(lot).add(0.94)
    // Whipped edge: the short, angled stitches are too fine to see from the next bay.
    const edge = min(local.x.abs().oneMinus(), float(1.7).sub(local.y.abs()))
    const wrap = local.x.add(local.y).add(edge.mul(0.68))
    const bound = edge.smoothstep(0.009, 0.017).oneMinus().mul(visibleDetail(wrap.fwidth(), 0.006))
    const stitch = wrap.mul(2 * Math.PI / 0.006).sin().mul(0.85).add(0.6).mul(bound)
    // Lose the contrast of the tiny cords with the dark boards when the
    // gaps between them go subpixel, especially in Fast without temporal AA.
    const fringe = loom.w.mul(visibleDetail(footprint.x, 0.009).oneMinus())
    const finish = mix(color, vec3(0.15, 0.062, 0.027), fringe.mul(0.86)).mul(light.add(stitch).max(0.15)).mul(loom.z)
    this.colorNode = finish
    this.sheenNode = finish.mul(0.37)
    this.sheenRoughnessNode = float(0.72)
    const slope = wool.rg.mul(1.08).mul(close).add(nap.rg.mul(0.23)).mul(rubbed.mul(-0.45).add(1))
    this.normalNode = worldNormalToView(normalWorldGeometry.add(vec3(slope.x, 0, slope.y)))
  }

  override dispose() {
    for (const map of this.maps) {
      map.dispose()
    }
    super.dispose()
  }
}
