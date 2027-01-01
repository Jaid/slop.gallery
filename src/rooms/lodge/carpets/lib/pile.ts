import type Spool from './Spool.ts'
import type {Node} from 'three/webgpu'

import {cameraPosition, float, positionWorld, select, vec2, vec3} from 'three/tsl'

import lodgeInterior from '#src/lib/gallery/lodgeInterior/layout.ts'
import UpholsteredSeatGeometry from '#src/lib/gallery/lodgeInterior/UpholsteredSeatGeometry.ts'
import {visibleDetail} from '#src/lib/materials/filters.ts'

import seatFeet from './feet.ts'

type Float = Node<'float'>
type Vec2 = Node<'vec2'>

const {size: [width, depth]} = lodgeInterior.rug
/** how far the pile around a foot gives way, in meters */
const dent = 0.045
/**
 * Cut pile of hand-spun wool, whose tufts stand `tuft` meters apart.
 *
 * The pile leans: looking along the nap shows the pale sides of the fibers and looking against it their dark tips, so the carpet changes as one walks round it. Under the feet of the seats it is pressed flat and leans away all round.
 */
export default function pile({pixel, place, spool, tuft}: {
  /** the longer side of a pixel on the carpet, in meters */
  pixel: Float
  /** from the middle of the carpet, in meters */
  place: Vec2
  spool: Spool
  tuft: number
}) {
  const broad = spool.readBroad(place, 1.7, 2.1).toVar('pileBroad')
  const patch = spool.readBroad(place, 9, 12).toVar('pilePatch')
  const clump = spool.read(place, 75, 62).toVar('pileClump')
  const tip = spool.read(place, 245, 230).toVar('pileTip')
  const fiber = spool.read(place, 900, 760).toVar('pileFiber')
  // Rows are never quite straight, and the tips of every tuft lean out over its neighbors, so the edges of a drawing fray by a fiber or two.
  const row = place.add(broad.xy.mul(0.014)).add(patch.xy.mul(0.006)).toVar('pileRow')
  const thread = row.add(tip.xy.mul(0.0034)).add(fiber.xy.mul(0.0012))
  const close = visibleDetail(pixel, tuft * 1.4).toVar('pileClose')
  const phase = row.div(tuft).add(tip.zw.mul(0.5)).add(clump.xy.mul(0.3)).mul(Math.PI * 2).toVar('pilePhase')
  const ridge = phase.cos()
  const shade = tip.z.mul(0.42).add(fiber.z.mul(0.42)).add(clump.z.mul(0.3)).sub(ridge.x.add(ridge.y).mul(0.1).mul(close)).add(1).max(0.3)
  const away = awayFromFeet(place).toVar('pileAway')
  const distance = away.length()
  const pressed = distance.smoothstep(0, dent).oneMinus().toVar('pilePressed')
  const outward = away.div(distance.max(0.0001)).mul(pressed.mul(pressed.oneMinus()).mul(4))
  // Steps and brushes leave the nap lying this way and that.
  const nap = vec2(0.1, 0.32).add(broad.zw.mul(1.1)).add(patch.zw.mul(0.5)).add(clump.zw.mul(0.3)).toVar('pileNap')
  const eye = cameraPosition.sub(positionWorld).normalize().toVar('pileEye')
  const slant = eye.y.abs().oneMinus()
  const flash = eye.xz.dot(nap).mul(0.42).add(slant.mul(slant).mul(0.22)).toVar('pileFlash')
  const light: Float = flash.add(1).mul(shade).mul(pressed.mul(-0.5).add(1))
  const slope: Vec2 = nap.mul(0.12).add(clump.xy.mul(0.34)).add(tip.xy.mul(0.42)).add(fiber.xy.mul(0.36)).add(phase.sin().mul(0.16).mul(close)).sub(outward.mul(0.5))
  return {
    /** The wool’s own color in this light, paler where the sides of its fibers show. */
    color: (dye: Node<'vec3'>) => dye.mul(flash.clamp(0, 1).mul(0.16).add(1)).add(vec3(0.005, 0.0038, 0.0024).mul(flash.clamp(0, 1))).mul(light),
    /** a few noises that change every 10 cm */
    patch,
    roughness: float(0.97),
    /** straight as the rows were knotted, in meters from the middle of the carpet */
    row,
    slope,
    /** where the tips at the place are rooted */
    thread,
  }
}

/** Where the nearest foot of a seat standing on the carpet lies from the place, as the way out from under it, in meters. */
function awayFromFeet(place: Vec2) {
  const half = UpholsteredSeatGeometry.footSize / 2
  let nearest: Vec2 = vec2(1, 0)
  const standing = seatFeet().filter(foot => Math.abs(foot.x) < width / 2 && Math.abs(foot.z) < depth / 2)
  for (const {x, yaw, z} of standing) {
    const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)]
    const at = place.sub(vec2(x, z))
    const local = vec2(at.x.mul(cos).sub(at.y.mul(sin)), at.x.mul(sin).add(at.y.mul(cos)))
    const beyond = local.abs().sub(half).max(0).mul(local.sign())
    const away = vec2(beyond.x.mul(cos).add(beyond.y.mul(sin)), beyond.y.mul(cos).sub(beyond.x.mul(sin))).toVar()
    nearest = select(away.dot(away).lessThan(nearest.dot(nearest)), away, nearest).toVar()
  }
  return nearest
}
