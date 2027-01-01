import type {Node} from 'three/webgpu'

import {attribute, cameraPosition, cameraProjectionMatrix, color, float, mix, modelWorldMatrix, normalWorldGeometry, positionGeometry, positionLocal, positionWorld, screenSize, texture, varying, vec2, vec3, vec4} from 'three/tsl'
import {MeshPhysicalNodeMaterial, MirroredRepeatWrapping} from 'three/webgpu'

import lodgeInterior from '#src/lib/gallery/lodgeInterior/layout.ts'
import {fringePitch} from '#src/lib/gallery/lodgeInterior/RugGeometry.ts'
import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'

import brush, {threads} from '../brush.ts'
import {visibleDetail, worldNormalToView} from '../filters.ts'
import pixelField from '../pixelFields/index.ts'
import {bandBy} from '../walls/localWallPlane.ts'
import {height, width} from './fireweed.ts'

type Vec2 = Node<'vec2'>

/** how far apart the knots stand, in meters */
const pitch = vec2(0.005, 0.0048)
/** Between how many pixels per meter the locks of the fringe gather into whole bundles: nearer without the temporal antialiasing of the heavy mode, where they would sparkle */
const [near, far] = graphicsProfile.postprocessing ? [230, 110] : [430, 210]
const flax = color(0xEC_C5_89)

/** The Lodge’s rug of clipped wool: the drawing of `fireweed`, gathered knot by knot, with uneven dye lots, a nap that shines with the viewing angle, a lane worn by feet between the sofa and the fire, an overcast edge and tassels of flax. Its geometry is `RugGeometry`. */
export default class FireweedMaterial extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      name: 'Fireweed',
      diffuseRoughness: 1,
      envMapIntensity: 0.08,
      specularIntensity: 0.24,
      roughness: 0.94,
    })
    const pattern = pixelField('fireweed', {
      width,
      height,
      anisotropy: graphicsProfile.surfaceAnisotropy,
      // The midnight blue of the field.
      blank: [0x17, 0x2D, 0x4A, 0xFF],
      color: true,
      wrapT: MirroredRepeatWrapping,
    })
    pattern.wrapS = MirroredRepeatWrapping
    const yarn = brush()
    this.addEventListener('dispose', () => yarn.dispose())
    const binding = attribute('binding', 'vec4')
    const gather = this.fringe(binding.z.step(0.001))
    // The dye lots, tufts and loose fibers take no notice of the symmetries of the drawing.
    const p = positionLocal.xz.negate()
    const pixel = p.fwidth().x.max(p.fwidth().y)
    const grain = (at: Vec2, x: number, y: number) => texture(yarn, at.mul(vec2(x / threads, y / threads))).sub(0.5).toVar()
    const warp = grain(p, 2.3, 1.8)
    const laid = p.add(warp.xy.mul(0.018))
    const stroke = grain(laid, 7, 18)
    const abrash = grain(laid, 31, 1.9)
    const row = laid.add(stroke.zw.mul(0.003)).add(abrash.xy.mul(0.002)).toVar()
    const clump = grain(row, 105, 69)
    const ply = grain(row, 197, 221)
    const hair = grain(row.add(clump.xz.mul(0.002)), 830, 1870)
    const beat = grain(row, 189, 16)
    // The drawing is pinched to the crown of each knot, but filtered by its own slope, as a few stray hairs should not blur a whole knot.
    const phase = row.div(pitch).add(clump.xy.mul(0.27)).add(ply.zw.mul(0.15))
    const close = visibleDetail(pixel, 0.0046)
    const pinch = phase.fract().smoothstep(0.1, 0.9).sub(0.5).mul(pitch).mul(close).mul(-0.7)
    const knot = row.add(pinch).add(ply.xy.mul(0.005)).add(hair.wz.mul(0.003))
    const [spanX, spanZ] = lodgeInterior.rug.size
    const scale = vec2(2 / spanX, 2 / spanZ)
    const base = p.mul(scale)
    const dye = texture(pattern, knot.mul(scale)).grad(base.dFdx(), base.dFdy()).rgb
    const traffic = p.x.add(warp.w.mul(0.44)).abs().smoothstep(0.24, 1.05).oneMinus()
    const worn = stroke.x.add(warp.z.mul(0.7)).add(clump.w.mul(0.4)).add(traffic.mul(0.45)).smoothstep(0.17, 0.96)
    const bare = worn.mul(ply.z.add(hair.x.mul(0.57)).smoothstep(0.21, 0.64).mul(0.33).add(0.047))
    const body = mix(dye, vec3(0.29, 0.21, 0.156), bare)
    const hem = binding.x.smoothstep(0.009, 0.015).oneMinus()
    // The overcasting follows the edge, not the warp. Its cords and the rows of knots fade to their mean as they get as thin as a pixel.
    const wrap = binding.y.add(binding.x.mul(0.48)).add(hair.w.mul(0.0007))
    const stitch = wrap.mul(2 * Math.PI / 0.005).sin().mul(visibleDetail(binding.y.fwidth(), 0.005)).mul(hem)
    const turn = phase.mul(Math.PI * 2)
    const rib = turn.cos().mul(close)
    const relief = rib.x.add(rib.y).mul(0.18).add(stitch.mul(0.42))
    const fleck = clump.z.mul(0.36).add(ply.a.mul(0.63)).add(hair.x.mul(0.94)).add(beat.b.mul(0.38)).add(relief)
    const lot = abrash.b.mul(0.25).add(stroke.b.mul(0.18)).add(warp.z.mul(0.19))
    const view = cameraPosition.sub(positionWorld).normalize()
    const shine = view.xz.dot(warp.yw.add(stroke.rg.mul(0.6))).mul(0.48).mul(worn.mul(-0.57).add(1))
    const light = lot.add(shine).add(0.97).mul(fleck.add(1).max(0.15)).mul(hem.mul(-0.11).add(1))
    // On a bundle, the twist of the tie at its neck gives way to long strands of flax.
    const tie = binding.x.sub(0.014).abs().smoothstep(0.003, 0.006).oneMinus()
    const twist = mix(binding.y.add(binding.x.mul(0.047)), binding.x, tie).mul(2980).add(ply.y.mul(1.43))
    const strand = twist.cos().mul(visibleDetail(pixel, 0.0021)).mul(0.48).add(hair.z.mul(0.77)).add(1)
    // Gathered, the bundles lie side by side, so the shadows between them and under their knots are drawn instead.
    const beside = float(fringePitch / 2000).sub(binding.w.abs())
    const groove = bandBy(beside, 0.0021, binding.w.fwidth().max(0.00001))
    const pinched = binding.x.sub(0.021).abs().smoothstep(0, 0.008).oneMinus().mul(visibleDetail(binding.x.fwidth(), 0.016))
    const gathered = binding.x.smoothstep(0.03, 0.075).mul(-0.16).add(0.74).add(tie.mul(0.14)).sub(pinched.mul(0.3)).mul(groove.mul(-0.62).add(1)).mul(hair.z.mul(0.34).add(1))
    const ends = flax.mul(mix(strand.mul(binding.z), gathered, gather))
    const wool = mix(body.mul(light), ends, binding.z.step(0.001))
    this.colorNode = wool
    this.sheenNode = wool.mul(0.41)
    this.sheenRoughnessNode = float(0.68)
    this.roughnessNode = worn.mul(-0.13).add(0.97)
    const slopes = turn.sin().mul(close).mul(0.18).add(clump.xy.mul(0.27)).add(ply.rg.mul(0.53)).add(hair.gb.mul(0.57)).add(stroke.xy.mul(0.095))
    const normal = mix(normalWorldGeometry, vec3(0, 1, 0), gather)
    this.normalNode = worldNormalToView(normal.add(vec3(slopes.x, hem.mul(0.22), slopes.y)))
  }

  /** Closes the gaps between the bundles, and between the locks of each, once they are too narrow for the screen, and returns how far they are closed there. */
  private fringe(isBundle: Node<'float'>) {
    const eye = cameraPosition.sub(modelWorldMatrix.mul(vec4(positionGeometry, 1)).xyz)
    // How much of their width the bundles show from here, which stand side by side along z.
    const across = eye.xy.length().div(eye.length().max(0.01))
    const pixels = cameraProjectionMatrix.mul(vec4(0, 1, 0, 0)).y.mul(screenSize.y).mul(0.5).div(eye.length().max(0.01))
    const gather = pixels.mul(across).smoothstep(far, near).oneMinus().mul(isBundle)
    const place = mix(positionGeometry.xz, attribute('gathered', 'vec2'), gather)
    this.positionNode = vec3(place.x, positionGeometry.y, place.y)
    return varying(gather)
  }
}
