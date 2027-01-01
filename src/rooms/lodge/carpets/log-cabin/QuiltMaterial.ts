import type {Weave} from './blocks.ts'

import {attribute, float, max, mix, normalWorldGeometry, positionGeometry, uv, vec2, vec3} from 'three/tsl'

import {insideBy, visibleDetail, worldNormalToView} from '#src/lib/materials/filters.ts'

import WoolMaterial from '../base/WoolMaterial.ts'
import Spool from '../lib/Spool.ts'
import {weaves} from './blocks.ts'

/** widths of what shows in the wools, in meters */
const twill = 0.0042
const herringbone = 0.024
const check = 0.03

/** Blanket wool in several weaves, every strip in colors of its own. */
export default class QuiltMaterial extends WoolMaterial {
  constructor() {
    super('Log cabin quilt')
    const spool = new Spool('log cabin')
    this.own(spool.map)
    const place = positionGeometry.xz
    const pixels = place.fwidth()
    const pixel = pixels.x.max(pixels.y).toVar('quiltPixel')
    const dye = attribute<'vec4'>('dye', 'vec4')
    const accent = attribute<'vec4'>('accent', 'vec4')
    const at = uv()
    const isWeave = (weave: Weave) => accent.w.sub(weaves.indexOf(weave)).abs().lessThan(0.5).toFloat()
    const broad = spool.readBroad(place, 5, 7).toVar('quiltBroad')
    const clump = spool.read(place, 70, 90).toVar('quiltClump')
    const yarn = spool.read(at, 95, 520).toVar('quiltYarn')
    const fiber = spool.read(place, 620, 700).toVar('quiltFiber')
    const thread = at.add(broad.xy.mul(0.004)).add(clump.xy.mul(0.0012)).toVar('quiltThread')
    /** Coverage of every other band of `width` along a coordinate. */
    const bands = (along: typeof thread.x, width: number) => {
      const distance = along.div(width * 2).fract().sub(0.5).abs().sub(0.25).mul(width * 2)
      return mix(float(0.5), insideBy(distance, pixel), visibleDetail(pixel, width * 2))
    }
    // The ridges of a twill climb one way and back down in the next column of a herringbone.
    const turned = thread.x.div(herringbone).fract().sub(0.5).abs().mul(herringbone)
    const ridge = bands(turned.add(thread.y), twill / 2).toVar('quiltRidge')
    const checks = bands(thread.x, check).add(bands(thread.y.add(check / 2), check)).mul(0.5)
    const lines = insideBy(thread.y.abs().sub(0.013).abs().sub(0.0028), pixel)
    // Flecks of other wools were carded into the yarn of a tweed.
    const fleck = spool.read(at, 110, 330)
    const flecks = fleck.r.add(fiber.a.mul(0.7)).smoothstep(0, 0.5).mul(0.6).toVar('quiltFlecks')
    const share = isWeave('tweed').mul(flecks).add(isWeave('herringbone').mul(ridge).mul(0.62)).add(isWeave('check').mul(checks).mul(0.85)).add(isWeave('stripe').mul(lines))
    const wool = mix(dye.rgb, accent.rgb, share)
    // Sewn down by hand along every seam, in stitches that pull the wool in.
    const gap = attribute<'vec2'>('reach', 'vec2').sub(at.abs()).toVar('quiltGap')
    const seam = gap.x.min(gap.y)
    const sunk = seam.smoothstep(0, 0.007).oneMinus().mul(visibleDetail(pixel, 0.014)).toVar('quiltSunk')
    const stitch = insideBy(max(seam.sub(0.0095).abs().sub(0.0011), at.x.div(0.017).fract().sub(0.5).abs().mul(0.017).sub(0.0048)), pixel).mul(gap.x.greaterThan(0.012).toFloat()).mul(visibleDetail(pixel, 0.006)).toVar('quiltStitch')
    const isPlain = isWeave('plain')
    const shade = yarn.r.mul(0.24).add(fiber.r.mul(0.3)).add(clump.r.mul(0.2)).add(broad.r.mul(0.2)).mul(isPlain.mul(-0.55).add(1)).add(1)
    const face = mix(wool.mul(shade), vec3(0.42, 0.32, 0.2), stitch.mul(fleck.g.mul(0.9).add(0.6)).mul(isPlain.oneMinus()))
    this.dye(face.mul(dye.w).mul(sunk.mul(-0.4).add(1)), 0.8)
    const slope = fiber.xy.mul(0.36).add(clump.zw.mul(0.3)).add(yarn.zw.mul(0.16)).add(vec2(0, ridge.sub(0.5).mul(0.14).mul(isWeave('herringbone'))))
    this.normalNode = worldNormalToView(normalWorldGeometry.add(vec3(slope.x, 0, slope.y)).normalize())
  }
}
