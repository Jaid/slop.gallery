import type {PanSection} from './pan.ts'
import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {color, float, mix, mx_noise_float, mx_worley_noise_float, vec2, vec3} from 'three/tsl'
import {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {heightNormal, visibleDetail} from '#src/lib/materials/filters.ts'
import MaterialOutputsNode from '#src/lib/rendering/MaterialOutputsNode.ts'

import {footprintOf} from '../lib/materials/carving.ts'
import {frameSurface} from '../lib/materials/frameAttributes.ts'
import frameStudio from '../lib/materials/frameStudio.ts'
import {floor, foot} from './pan.ts'

type Float = Node<'float'>

/** What is known about a point of the pan, from the attributes `panSweep` gives it. */
function panSurface({rim}: PanSection) {
  const surface = frameSurface()
  const {across, isOrnament, openingHalf, position: p, reach: turned} = surface
  const out = openingHalf.toVar('panOut')
  const up = p.z.sub(floor).toVar('panUp')
  return {
    ...surface,
    /** 1 on the block behind the pan it hangs by */
    block: isOrnament.oneMinus(),
    /** 0 along the sides, up to 1 in the middle of a corner */
    corner: turned.mul(2).sin().abs(),
    /** 1 on the crease where the wall rises, out to nothing about a centimeter away */
    crease: out.sub(foot + 0.001).abs().add(up.max(0).mul(0.7)).smoothstep(0.014, 0.001),
    /** how far out past the picture it lies, in meters */
    out,
    /** 1 on its outside, behind the rim */
    outside: across.smoothstep(rim, rim + 0.003).mul(isOrnament),
    pixel: footprintOf(surface),
    /** how far over the floor it lies, in meters */
    up,
  }
}
/** Fine scratches in a direction, each a few centimeters long, 0 to 1. */
function scratches({pixel, position: p}: ReturnType<typeof panSurface>, angle: number, fine: number, seed: number) {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
  const [along, across]: [Float, Float] = [p.x.mul(cos).add(p.y.mul(sin)), p.y.mul(cos).sub(p.x.mul(sin))]
  const lines = mx_noise_float(vec3(along.mul(7), across.mul(fine), seed)).abs().smoothstep(0.075, 0)
  return lines.mul(mx_noise_float(vec3(along.mul(17), across.mul(fine / 9), seed + 7)).smoothstep(0.12, 0.42)).mul(visibleDetail(pixel, 0.8 / fine))
}

/** Aluminum that has seen an oven every week: gray and dull, scoured in all directions, with butter burned to varnish wherever a sponge doesn’t reach. */
export default class OldAluminum extends MeshPhysicalNodeMaterial {
  constructor(section: PanSection) {
    super({
      envMap: frameStudio,
      envMapIntensity: 1.1,
    })
    const surface = panSurface(section)
    const {block, corner, crease, out, outside, pixel, position: p, up} = surface
    const cloud = mx_noise_float(p.mul(9)).toVar('panCloud')
    const blotch = mx_noise_float(p.mul(34).add(5)).toVar('panBlotch')
    const fine = mx_noise_float(p.mul(170)).mul(visibleDetail(pixel, 0.006)).toVar('panFine')
    const wall = up.smoothstep(0.001, 0.008)
    // What ran down the wall and burned on.
    const run = mx_noise_float(vec3(p.xy.mul(105), p.z.mul(15))).mul(wall).toVar('panRun')
    const kept = crease.mul(0.58).add(corner.mul(out.smoothstep(0.07, 0.13)).mul(0.4)).add(out.smoothstep(0.016, 0.007).mul(0.26)).add(wall.mul(0.05))
    const burnt = kept.add(cloud.mul(0.4)).add(blotch.mul(0.36)).add(run.mul(0.62)).add(fine.mul(0.2)).toVar('panBurnt')
    const varnish = burnt.smoothstep(0.14, 0.58).toVar('panVarnish')
    const char = burnt.smoothstep(0.5, 0.92).toVar('panChar')
    // Scale in hard specks of two sizes, in clusters, thickest on the wall and the rim.
    const crowd = mx_noise_float(p.mul(43).add(9)).mul(0.9).add(cloud.mul(0.4)).add(wall.mul(0.42)).toVar('panCrowd')
    const dots = (size: number, from: number) => mx_worley_noise_float(p.mul(1 / size)).add(fine.mul(0.12)).smoothstep(0.31, 0.17).mul(crowd.smoothstep(from, from + 0.3)).mul(visibleDetail(pixel, size * 0.7))
    const speck = dots(0.0046, 0.14).max(dots(0.0024, 0.02).mul(0.85)).toVar('panSpeck')
    const scratch = scratches(surface, 0.7, 560, 1).add(scratches(surface, -0.5, 690, 2)).add(scratches(surface, 1.9, 610, 3)).min(1).mul(char.oneMinus()).toVar('panScratch')
    const bare = mix(color(hsl.integer(95, 4, 83)), color(hsl.integer(76, 14, 68)), cloud.mul(0.6).add(blotch.mul(0.5)).add(0.4).clamp())
    // Butter turns golden first, then brown, and in the end as black and blue as an old stove.
    const amber = mix(color(hsl.integer(70, 58, 62)), color(hsl.integer(54, 56, 34)), burnt.smoothstep(0.24, 0.66))
    const black = mix(color(hsl.integer(46, 34, 14)), color(hsl.integer(265, 22, 17)), blotch.add(cloud).mul(0.7).add(0.45).clamp())
    const pan = mix(mix(bare, amber, varnish.mul(0.8)), black, char.mul(0.92))
    const marked = mix(pan, color(hsl.integer(46, 38, 15)), speck.mul(0.84)).mul(scratch.mul(0.3).add(1))
    this.colorNode = mix(marked.mul(outside.mul(-0.35).add(1)), color(hsl.integer(60, 20, 14)), block)
    this.metalnessNode = mix(float(0.8), float(0.15), varnish.mul(0.5).add(char.mul(0.5)).max(speck)).mul(block.oneMinus())
    const roughness = float(0.4).add(cloud.mul(0.07)).add(fine.mul(0.1)).add(speck.mul(0.25)).add(char.mul(0.08)).add(block.mul(0.4)).toVar('panRoughness')
    this.roughnessNode = roughness
    // Decades of use have left no part of it quite flat.
    this.normalNode = heightNormal(cloud.mul(0.0012).add(blotch.mul(0.00018)).add(fine.mul(0.00003)).sub(scratch.mul(0.00003)).add(speck.mul(0.00014)).add(char.mul(0.0001)))
    // Far too dull to mirror the cookies on it.
    this.mrtNode = new MaterialOutputsNode({metalrough: vec2(0, roughness)})
  }
}
