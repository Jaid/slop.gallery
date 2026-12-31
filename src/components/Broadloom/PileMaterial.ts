import type {ColorRepresentation, Node} from 'three/webgpu'

import {attribute, cameraPosition, materialColor, normalWorldGeometry, positionWorld, texture, vec2, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {hallwayCarpet} from '#src/lib/gallery/hallwayCarpet.ts'
import {environmentSeed} from '#src/lib/gameSeed.ts'
import {visibleDetail, worldNormalToView} from '#src/lib/materials/filters.ts'

import brush, {threads} from './brush.ts'

/** how far apart the tufts stand, in meters */
const pitch = 0.0064
const up = vec3(0, 1, 0)
/** Turns a direction the way that turns `from` into `to`, both of unit length and never opposite, by the shortest arc. */
const turned = (direction: Node<'vec3'>, from: Node<'vec3'>, to: Node<'vec3'>) => {
  const middle = from.add(to)
  return direction.sub(middle.mul(middle.dot(direction).div(from.dot(to).add(1)))).add(to.mul(from.dot(direction).mul(2)))
}

/**
 * A deep, closely tufted saxony, two shades of its `color` spun together, whose long pile takes the marks of a brush.
 *
 * The geometry lays it out: `cloth` tells where every vertex lies on the carpet in meters, which on a level floor is its place in the world, so the yarn neither turns nor starts again where the floor turns a corner, and `shade` how much light reaches it. The color is a uniform, so every dye shares one shader.
 */
export default class PileMaterial extends MeshStandardNodeMaterial {
  constructor(color: ColorRepresentation) {
    super({
      name: 'Saxony pile',
      color,
      envMapIntensity: 0.08,
      roughness: 0.94,
    })
    const comb = brush()
    this.addEventListener('dispose', () => comb.dispose())
    const p = attribute<'vec2'>('cloth', 'vec2')
    // Lay every face of a stair flat, so the pile leans, shines and hides its roots on a riser as it does on the floor.
    const normal = normalWorldGeometry
    const eye = turned(cameraPosition.sub(positionWorld).normalize(), normal, up)
    // Broad changes of direction, the tracks left by brushing and small clumps of pile leaning together.
    const sweep = texture(comb, p.add(p.yx.mul(vec2(0.34, -0.34))).mul(vec2(0.016, 0.026))).sub(0.5)
    const bent = p.add(sweep.rg.mul(0.068))
    const streak = texture(comb, bent.mul(vec2(0.021, 0.29))).sub(0.5)
    const lock = texture(comb, bent.add(bent.yx.mul(vec2(-0.49, 0.49))).mul(vec2(0.46, 0.67))).sub(0.5)
    const lean = sweep.ba.add(streak.rg.mul(0.26)).add(lock.ba.mul(0.32))
    // A tooth in the cut ends of the twisted yarn. The rows are staggered and each pair of plies wanders off course, below a veil of splayed fibers. The ribs filter out before they beat against the pixels.
    const course = bent.add(lock.rg.mul(0.005)).div(pitch)
    const tuft = texture(comb, course.mul(1 / threads)).sub(0.5)
    const twist = p.add(p.yx.mul(vec2(0.79, -0.79))).add(lock.ba.mul(0.005))
    const fiber = texture(comb, twist.mul(vec2(6.7, 26))).sub(0.5)
    const curl = texture(comb, course.add(course.yx.mul(vec2(-0.49, 0.49))).mul(vec2(0.028, 0.016))).sub(0.5)
    const fuzz = texture(comb, bent.mul(vec2(31, 16))).sub(0.5)
    const close = visibleDetail(p.fwidth().x.max(p.fwidth().y), pitch * 0.8)
    const rib = course.add(lock.rg.mul(0.65)).add(tuft.ar.mul(0.88)).add(curl.rg.mul(0.27)).mul(Math.PI * 2)
    const tips = rib.cos().mul(close)
    // Looking against the nap shows more of the paler sides of the wool, so its luster follows the eye instead of being painted on.
    const slant = eye.y.abs().oneMinus().pow(2)
    const flash = eye.xz.dot(lean).mul(0.56).add(slant.mul(0.67))
    const fleck = tuft.a.mul(0.6).add(curl.b.mul(0.61)).add(fiber.b.mul(0.87)).add(fuzz.b.mul(0.86)).add(tips.x.add(tips.y).mul(0.129))
    const lot = streak.b.mul(0.115).add(lock.g.mul(0.32)).add(sweep.g.mul(0.105))
    const light = flash.add(lot).add(0.97).mul(fleck.add(0.98).max(0.32)).mul(attribute<'float'>('shade', 'float'))
    const heather = tuft.a.add(lock.a.mul(0.5)).mul(vec3(0.28, 0.042, -0.13)).add(1)
    this.colorNode = materialColor.rgb.mul(heather).mul(light)
    const slope = lean.mul(0.09).add(tuft.rg.mul(0.38)).add(curl.ag.mul(0.44)).add(fiber.gr.mul(0.51)).add(fuzz.ra.mul(0.46)).add(rib.sin().mul(close).mul(0.13))
    this.normalNode = worldNormalToView(turned(vec3(slope.x, 1, slope.y), up, normal))
  }
}
let shared: PileMaterial | undefined

/** The page’s one pile in this game’s dye, for every part of the carpet. It lives as long as the page: borrow it, never dispose it. */
export function pile() {
  return shared ??= new PileMaterial(hallwayCarpet(environmentSeed))
}
