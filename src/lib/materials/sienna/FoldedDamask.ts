import type {Node} from 'three/webgpu'

import {float, mix, vec2} from 'three/tsl'

import {damaskCoverage, foliage, motif, printSilk, sprig} from '../DamaskWallpaperMaterial.ts'
import {inside, insideBy, visibleDetail} from '../filters.ts'
import {repeat} from '../sdf.ts'
import {wallPlane} from '../walls/wallPlane.ts'
import WallFinish from './WallFinish.ts'

/**
 * The original half-drop, for this particular scale. Fold toward the nearer column edge. The next center is then 150–300 mm away: only its two diagonal leaves can reach us (the cartouche reaches at most 140 mm). The other neighbor is at least 300 mm away. And the neighbor’s pomegranate is level with our sprig.
 */
export function foldedPrint(point: Node<'vec2'>) {
  const pitch = 0.3
  const height = 0.86
  const scale = 0.215
  const column = point.x.div(pitch)
  const x = column.fract().sub(0.5).abs().mul(pitch)
  const y = point.y.add(column.floor().mod(2).mul(height / 2))
  const across = repeat(y, height)
  const local = vec2(x, repeat(y.sub(height / 2), height)).div(scale)
  const own = motif(local)
  const next = foliage(vec2(float(pitch).sub(x), across).div(scale))
  const flower = sprig(vec2(x, across).div(scale))
  return {
    /** signed distances in meters */
    shape: own.shape.min(next.shape).min(flower).mul(scale),
    cuts: own.cuts.max(own.shape).min(next.veins.max(next.shape)).mul(scale),
    heart: own.heart.mul(scale),
  }
}

/** Keep drawing the fruit while its body is still several pixels across. The old 60 mm fade measured its leaves, losing the entire print at the far corner. */
export default class FoldedDamask extends WallFinish {
  constructor() {
    super({
      name: 'Folded damask',
      envMapIntensity: 0.8,
    })
    const {p, pixel} = wallPlane()
    const footprint = p.x.fwidth().mul(p.y.fwidth()).sqrt()
    const {shape, cuts} = foldedPrint(p)
    const print = insideBy(shape, pixel).mul(inside(cuts).mul(visibleDetail(footprint, 0.006)).oneMinus())
    const gold = mix(float(damaskCoverage), print, visibleDetail(footprint.max(pixel.mul(0.35)), 0.17))
    printSilk(this, p.x, p.y, footprint, gold)
  }
}
