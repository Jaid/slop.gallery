import type {FrameSurface} from '../materials/frameAttributes.ts'
import type {CookieId} from './designs.ts'
import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {array, color, float, mix, mx_noise_float, mx_worley_noise_float, normalLocal, vec2, vec3} from 'three/tsl'
import {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {riseNormal, visibleDetail} from '#src/lib/materials/filters.ts'

import {ornamentMember} from '../frameGeometry.ts'
import {footprintOf} from '../materials/carving.ts'
import {frameSurface} from '../materials/frameAttributes.ts'
import frameStudio from '../materials/frameStudio.ts'
import {designs} from './designs.ts'
import icing from './icing.ts'
import {cookieSpan, sheetLayout, steepest} from './sheetLayout.ts'

type Float = Node<'float'>

/** Butter dough rolled out by hand: pale and sandy, golden where it is thin and at its rim, darker underneath where it lay on the tray. */
function butterCookie({position: p}: FrameSurface, pixel: Float, rim: Float, seed: Float) {
  const swell = mx_noise_float(p.mul(46)).toVar('cookieSwell')
  const grain = mx_noise_float(p.mul(420)).mul(visibleDetail(pixel, 0.0024)).toVar('cookieGrain')
  const pores = mx_worley_noise_float(p.mul(310)).smoothstep(0.2, 0.05).mul(swell.smoothstep(-0.3, 0.35)).mul(visibleDetail(pixel, 0.002))
  const own = seed.mul(0.618).fract()
  const golden = rim.smoothstep(0.1, 1).mul(0.62).add(normalLocal.z.smoothstep(0.75, 0).mul(0.3)).add(swell.mul(0.22)).add(own.mul(0.26)).sub(0.06).clamp()
  const dough = mix(color(hsl.integer(86, 58, 86)), color(hsl.integer(68, 74, 60)), golden)
  return {
    color: dough.mul(grain.mul(0.13).add(1)).mul(pores.mul(-0.3).add(1)),
    height: swell.mul(0.0007).add(grain.mul(0.00016)).sub(pores.mul(0.0004)),
  }
}

/** Cookies laid out by `laidOut`, their designs numbered by their places in `cookies`: dough with the icing of `icing.ts`. Two lookups tell all about the icing, whose slopes blur away with the distance instead of glittering. */
export default class CookieMaterial extends MeshPhysicalNodeMaterial {
  /** resolves once the cookies are iced, see {@link icing} */
  readonly ready: Promise<void>

  constructor(cookies: ReadonlyArray<CookieId>) {
    super({
      envMap: frameStudio,
      envMapIntensity: 0.7,
      specularIntensity: 0.6,
    })
    const {ready, relief, tone} = icing(cookies)
    this.ready = ready
    const {columns, rows} = sheetLayout(cookies.length)
    const surface = frameSurface()
    const {cavity: rim, member, openingHalf: size, plane, position: p} = surface
    const pixel = footprintOf(surface)
    // Nvidia can interpolate a whole number a hair too low.
    const seed = surface.reach.round()
    const design = member.sub(ornamentMember).round()
    const glosses = cookies.map(id => designs[id].gloss)
    const gloss: Float = glosses.some(own => own !== glosses[0]) ? array(glosses.map(own => float(own))).element(design.toInt()).toVar('cookieGloss') : float(glosses[0])
    const place = plane.div(cookieSpan).add(0.5)
    const at = vec2(design.mod(columns), design.div(columns).floor()).add(place).div(vec2(columns, rows)).toVar('cookieAt')
    const colored = tone.sample(at).toVar('cookieIcing')
    const formed = relief.sample(at).toVar('cookieRelief')
    const cover = colored.a
    const shelter = formed.b
    const dough = butterCookie(surface, pixel, rim, seed)
    // Coarse sugar takes the color of the icing it fell on, some crystals clear and some deep, and a few of them catch the light.
    const crystals = mx_worley_noise_float(p.mul(620))
    const near = visibleDetail(pixel, 0.0016)
    const facet = mx_noise_float(p.mul(540).add(11)).toVar('cookieFacet')
    const grains = crystals.smoothstep(0.62, 0.15)
    const sugar = formed.a.mul(grains).mul(near).toVar('cookieSugar')
    // Icing in a gap is lit by the icing round it, so it turns deeper rather than gray.
    const own = colored.rgb.div(cover.max(0.02))
    const deep = mix(float(1), own.mul(0.75).add(0.12), shelter.mul(0.85))
    const iced = colored.rgb.mul(deep).mul(mx_noise_float(p.mul(70)).mul(0.05).add(1))
    // White sugar stays white, colored sugar has its dark crystals.
    const depth = own.dot(vec3(0.3, 0.55, 0.15)).oneMinus().mul(0.75).add(0.2).clamp()
    const grain = iced.mul(facet.mul(depth).add(1)).add(cover.mul(facet.smoothstep(0.28, 0.6)).mul(0.4)).mul(mix(depth.mul(-0.3).add(1), float(1.05), grains))
    const sweet = mix(iced, mix(iced.mul(0.97).add(cover.mul(0.05)), grain, near), formed.a)
    this.colorNode = sweet.add(dough.color.mul(shelter.mul(-0.55).add(1)).mul(cover.oneMinus()))
    this.roughnessNode = mix(float(0.8), mix(gloss.mul(-0.28).add(0.66), facet.smoothstep(0.1, 0.5).mul(-0.3).add(0.5), formed.a), cover)
    this.clearcoatNode = cover.mul(gloss.mul(0.62).add(0.06)).mul(formed.a.oneMinus())
    this.clearcoatRoughnessNode = gloss.mul(-0.3).add(0.46)
    // How far the icing rises to the next pixel over and down, from its slopes, and the dough and the sugar from their own.
    const slope = formed.rg.mul(2).sub(1).mul(steepest).mul(size)
    const fine = dough.height.mul(cover.oneMinus()).add(sugar.mul(0.00045))
    this.normalNode = riseNormal(vec2(slope.dot(plane.dFdx()).add(fine.dFdx()), slope.dot(plane.dFdy()).add(fine.dFdy())))
  }
}
