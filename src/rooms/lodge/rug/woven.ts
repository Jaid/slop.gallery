import type {Cut} from './Cloth.ts'
import type {Rug} from './loadRug.ts'
import type {Node} from 'three/webgpu'

import renderCanvasTexture from 'canvas-textures/three'
import {attribute, cameraPosition, color, float, mix, normalWorldGeometry, positionLocal, positionWorld, texture, vec2, vec3} from 'three/tsl'
import {MeshPhysicalNodeMaterial, MirroredRepeatWrapping} from 'three/webgpu'

import brush, {threads} from '#src/components/Broadloom/brush.ts'
import {visibleDetail, worldNormalToView} from '#src/lib/materials/filters.ts'
import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'

import Cloth, {halfDepth, halfWidth, rectangle} from './Cloth.ts'
import Draft from './Draft.ts'

type Drawing = (draft: Draft) => void

type Design = {
  /** Optional luminous embroidery. Only the dye moves, never the underlying wool. */
  brocade?: {
    draw: Drawing
    offset: (point: Node<'vec2'>) => Node<'vec2'>
  }
  cut?: Cut
  draw: Drawing
  flat?: boolean
  fringe?: boolean
  name: string
  /** A drawing of the lower right quarter, reflected across both axes. */
  quarter?: boolean
}

export default function woven(design: Design): Rug {
  return {
    geometry: () => new Cloth(design.cut ?? rectangle, !!design.fringe),
    material: () => new Wool(design),
  }
}

/** Rasterize the pattern once per mount, one texel every 2 mm. Keep only the GPU copy after upload. */
function chart(name: string, draw: Drawing, width: number, height: number, quarter = false) {
  const map = renderCanvasTexture({
    name,
    width,
    height,
    resolution: 0.5,
    anisotropy: graphicsProfile.surfaceAnisotropy,
    retain: false,
    draw(ctx) {
      if (!quarter) {
        ctx.translate(width / 2, height / 2)
      }
      draw(new Draft(ctx))
    },
  })
  map.flipY = false
  if (quarter) {
    map.wrapS = MirroredRepeatWrapping
    map.wrapT = MirroredRepeatWrapping
  }
  return map
}
class Wool extends MeshPhysicalNodeMaterial {
  constructor({name, quarter, draw, flat, fringe, brocade}: Design) {
    super({
      name,
      diffuseRoughness: 1,
      envMapIntensity: 0.08,
      specularIntensity: 0.24,
      roughness: 0.94,
    })
    const width = quarter ? halfWidth : 2 * halfWidth
    const height = quarter ? halfDepth : 2 * halfDepth
    const pattern = chart(name, draw, width, height, quarter)
    // Only the central disk has moving embroidery. Don’t allocate an entire second rug for it.
    const disk = 2048
    const silk = brocade && chart(`${name} · silk`, brocade.draw, disk, disk)
    const yarn = brush()
    this.addEventListener('dispose', () => {
      pattern.dispose()
      silk?.dispose()
      yarn.dispose()
    })
    // The undisturbed coordinates in meters. Changes of dye lot, tufts and loose fibers are independent of the symmetries of the drawing.
    const p = positionLocal.xz.negate()
    const pixel = p.fwidth().x.max(p.fwidth().y)
    const grain = (at: Node<'vec2'>, x: number, y: number) => texture(yarn, at.mul(vec2(x / threads, y / threads))).sub(0.5).toVar()
    const warp = grain(p, 2.3, 1.8)
    const laid = p.add(warp.xy.mul(0.018))
    const stroke = grain(laid, 7, 18)
    const abrash = grain(laid, 31, 1.9)
    const row = laid.add(stroke.zw.mul(0.003)).add(abrash.xy.mul(0.002)).toVar()
    const clump = grain(row, 105, 69)
    const ply = grain(row, flat ? 260 : 197, 221)
    const hair = grain(row.add(clump.xz.mul(0.002)), 830, 1870)
    const beat = grain(row, 189, 16)
    // Pinch the design to the crown of the yarn. Sample with the original derivatives: a few stray hairs should not blur a whole knot.
    const pitch = flat ? vec2(0.0045, 0.006) : vec2(0.005, 0.0048)
    const phase = row.div(pitch).add(clump.xy.mul(0.27)).add(ply.zw.mul(0.15))
    const near = visibleDetail(pixel, 0.0046)
    const gather = phase.fract().smoothstep(0.1, 0.9).sub(0.5).mul(pitch).mul(near).mul(-0.7)
    const point = row.add(gather).add(ply.xy.mul(0.005)).add(hair.wz.mul(0.003)).toVar()
    const scale = vec2(1000 / width, 1000 / height)
    const base = p.mul(scale)
    let dye: Node<'vec3'> = texture(pattern, point.mul(scale).add(quarter ? 0 : 0.5)).grad(base.dFdx(), base.dFdy()).rgb
    if (brocade && silk) {
      const address = brocade.offset(p).mul(1000 / disk)
      const embroidery = texture(silk, brocade.offset(point).mul(1000 / disk).add(0.5)).grad(address.dFdx(), address.dFdy())
      dye = mix(dye, embroidery.rgb, embroidery.a)
    }
    // Footfalls between sofa and fire break the nap, letting softer, paler wool show between the knots.
    const traffic = p.x.add(warp.w.mul(0.44)).abs().smoothstep(0.24, 1.05).oneMinus()
    const worn = stroke.x.add(warp.z.mul(0.7)).add(clump.w.mul(0.4)).add(traffic.mul(0.45)).smoothstep(0.17, 0.96)
    const bare = worn.mul(ply.z.add(hair.x.mul(0.57)).smoothstep(0.21, 0.64).mul(0.33).add(0.047))
    const body = mix(dye, vec3(0.29, 0.21, 0.156), bare)
    const binding = attribute('binding', 'vec3')
    const hem = binding.x.smoothstep(0.009, 0.015).oneMinus()
    // Overcasting follows the cut, not the warp. The cords and ribs fade to their mean as they approach a pixel.
    const wrap = binding.y.add(binding.x.mul(0.48)).add(hair.w.mul(0.0007))
    const stitch = wrap.mul(2 * Math.PI / 0.005).sin().mul(visibleDetail(binding.y.fwidth(), 0.005)).mul(hem)
    const turn = phase.mul(Math.PI * 2)
    const rib = turn.cos().mul(near)
    const relief = (flat ? rib.x.mul(0.41).add(rib.y.mul(0.14)) : rib.x.add(rib.y).mul(0.18)).add(stitch.mul(0.42))
    const fleck = clump.z.mul(0.36).add(ply.a.mul(0.63)).add(hair.x.mul(0.94)).add(beat.b.mul(0.38)).add(relief)
    const lot = abrash.b.mul(flat ? 0.28 : 0.25).add(stroke.b.mul(0.18)).add(warp.z.mul(0.19))
    const view = cameraPosition.sub(positionWorld).normalize()
    const shine = view.xz.dot(warp.yw.add(stroke.rg.mul(0.6))).mul(flat ? 0.16 : 0.48).mul(worn.mul(-0.57).add(1))
    const light = lot.add(shine).add(0.97).mul(fleck.add(1).max(0.15)).mul(hem.mul(-0.11).add(1))
    let wool = body.mul(light)
    if (fringe) {
      // For a tassel, binding follows the length and width of its bundle. Cross wraps at the neck give way to long flax strands.
      const tie = binding.x.sub(0.014).abs().smoothstep(0.003, 0.006).oneMinus()
      const twist = mix(binding.y.add(binding.x.mul(0.047)), binding.x, tie).mul(2980).add(ply.y.mul(1.43))
      const strand = twist.cos().mul(visibleDetail(pixel, 0.0021)).mul(0.48).add(hair.z.mul(0.77)).add(1)
      const strands = color(0xEC_C5_89).mul(strand).mul(binding.z)
      // Once the dark grooves are subpixel, read the bundle as a whole rather than flashing bright individual crowns.
      const ends = mix(color(0xBC_96_67), strands, visibleDetail(p.y.fwidth(), 0.015))
      wool = mix(wool, ends, binding.z.step(0.001))
    }
    this.colorNode = wool
    if (brocade) {
      // Let the silk glimmer through the fireguard’s shadows, leaving the indigo ground in shade.
      const luminous = dye.r.max(dye.g).smoothstep(0.18, 0.82)
      this.emissiveNode = wool.mul(luminous.mul(0.61).add(0.092))
    }
    this.sheenNode = wool.mul(0.41)
    this.sheenRoughnessNode = float(0.68)
    this.roughnessNode = worn.mul(-0.13).add(0.97)
    const slopes = turn.sin().mul(near).mul(flat ? vec2(0.22, 0.105) : vec2(0.18)).add(clump.xy.mul(0.27)).add(ply.rg.mul(0.53)).add(hair.gb.mul(0.57)).add(stroke.xy.mul(0.095))
    this.normalNode = worldNormalToView(normalWorldGeometry.add(vec3(slopes.x, hem.mul(0.22), slopes.y)))
  }
}
