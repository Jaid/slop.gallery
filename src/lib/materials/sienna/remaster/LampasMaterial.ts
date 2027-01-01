import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {color, float, mix, modelPosition, roughness, texture, vec2} from 'three/tsl'
import {MeshStandardNodeMaterial, MirroredRepeatWrapping} from 'three/webgpu'

import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'
import MaterialOutputsNode from '#src/lib/rendering/MaterialOutputsNode.ts'

import {slopeNormal, visibleDetail} from '../../filters.ts'
import pixelField from '../../pixelFields/index.ts'
import {size as grainSize} from '../../vesper/limeAndLeaf.ts'
import stampCoverage from '../ornament/stampCoverage.ts'
import wallLayout from '../wallLayout.ts'
import {height, pitch, reach, repeatHeight, width} from './lampasDie.ts'

const {postprocessing, surfaceAnisotropy: anisotropy} = graphicsProfile
const tau = Math.PI * 2
/** how far apart the gilt strips and the silk ends lie, in meters */
const [strip, end] = [0.0012, 0.0009]

/**
 * The Sienna’s damask rewoven as a lampas: the same crimson, gold, half-drop and pomegranate, redrawn by hand, with strips of gilt laid across a silk satin and bound down in a twill. Between the fruits the satin shows florets in its own color, hardly more than another luster.
 */
export default class LampasMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({
      name: 'Gilt lampas',
      envMapIntensity: 0.7,
    })
    const {foot, head, p, pixel, side} = wallLayout()
    const die = pixelField('lampasDie', {
      width,
      height,
      anisotropy,
      blank: [128, 128, 0, 0],
    })
    die.wrapS = MirroredRepeatWrapping
    const uv = vec2(p.x.div(pitch), p.y.div(repeatHeight))
    const stamp = texture(die, uv).toVar()
    const gilt = stampCoverage(stamp.b, reach, pixel).toVar()
    const floret = stampCoverage(stamp.a, reach, pixel).toVar()
    // The mirrored half of the print rises the other way.
    const mirrored = uv.x.mod(2).lessThan(1).select(float(1), float(-1))
    const padding = stamp.rg.sub(128 / 255).mul(vec2(mirrored, 1))
    const grain = pixelField('limeAndLeaf', {
      width: grainSize,
      height: grainSize,
      anisotropy,
      blank: [128, 128, 128, 128],
    })
    const at = p.add(modelPosition.xz)
    const wash = texture(grain, at.mul(0.21)).sub(0.5).toVar()
    // Uneven threads, drawn out along the strips and along the warp.
    const slub = texture(grain, at.mul(vec2(0.37, 5.3))).a.sub(0.5).toVar()
    const streak = texture(grain, at.mul(vec2(6.1, 0.29))).a.sub(0.5).toVar()
    const near = visibleDetail(pixel, 0.0024).toVar()
    // Each strip passes under a binding thread every 5 mm, a quarter of that further along than the one below it.
    const course = p.y.div(strip)
    const ties = p.x.div(0.0048).add(course.floor().mul(0.25)).fract().sub(0.5).abs().smoothstep(0.03, 0.13).toVar()
    const across = course.mul(tau)
    const crown = across.cos().mul(-0.5).add(0.5).mul(ties)
    const warp = p.x.div(end).mul(tau)
    const satin = warp.cos().mul(0.5).add(0.5)
    const silk = mix(color(hsl.integer(17, 90, 9)), color(hsl.integer(20, 92, 17.5)), wash.b.mul(0.55).add(streak.mul(0.5)).add(0.5).clamp())
    const ground = silk.mul(floret.mul(0.25).add(1)).mul(satin.sub(0.5).mul(near).mul(0.3).add(1))
    const metal = mix(color(hsl.integer(70, 70, 48)), color(hsl.integer(80, 66, 66)), wash.b.mul(0.5).add(slub.mul(0.34)).add(0.5).clamp())
    // The silk shows through between the strips, as dark on average as it does up close.
    const thread = mix(float(0.66), crown.mul(0.62).add(0.36), near)
    const shade = this.shade(side.min(foot).min(head))
    this.colorNode = mix(ground, metal.mul(thread).mul(1.1), gilt).mul(shade)
    this.metalnessNode = gilt.mul(0.32)
    this.roughnessNode = mix(mix(float(0.78), float(0.66), floret).add(streak.mul(0.12)), slub.mul(0.14).add(0.45), gilt).clamp(0.3, 0.9)
    const threads = mix(vec2(warp.sin().mul(-0.16), 0), vec2(ties.oneMinus().mul(0.05), across.sin().mul(0.2)), gilt).mul(near)
    const drift = mix(vec2(streak.mul(0.1), 0), vec2(0, slub.mul(0.09)), gilt).add(wash.rg.mul(0.05))
    this.normalNode = slopeNormal(padding.mul(1.15).mul(visibleDetail(pixel, 0.012)).add(threads).add(drift))
    // The gilt glows by the lamps alone; traced reflections would mirror the frames hung on it.
    this.mrtNode = new MaterialOutputsNode({metalrough: vec2(0, roughness)})
  }

  /** Less light reaches the paper along its moldings, which the ambient occlusion of the heavy mode shows by itself in part. */
  private shade(distance: Node<'float'>) {
    const dim = postprocessing ? 0.22 : 0.38
    return distance.smoothstep(0, 0.14).mul(dim).add(1 - dim)
  }
}
