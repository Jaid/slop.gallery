import type {Node} from 'three/webgpu'
import type {WoodMarks} from 'wood-materials'

import {float, vec2} from 'three/tsl'
import {layerMarks, scuffs} from 'wood-materials'

import lodge, {lodgeFloorboards, lodgeFloorOil} from '#src/lib/gallery/lodge.ts'
import interior from '#src/lib/gallery/lodgeInterior/layout.ts'

import {visibleDetail} from '../filters.ts'
import {floorPlane, tileAt} from '../floors/layout.ts'
import {lightIndoors} from '../lights/index.ts'
import PlankFloorMaterial from '../PlankFloorMaterial.ts'
import {turn} from '../sdf.ts'

type Vec2 = Node<'vec2'>

/** How close the point lies to the fire, from 0 to 1, where everyone stands to warm up and grit gets trodden in. */
function fireside(p: Vec2) {
  const {hearth} = interior.fireplace
  return vec2(p.x.mul(0.41), p.y.sub(hearth.z - hearth.size[2] / 2)).length().smoothstep(0.39, 1.31).oneMinus()
}
/** Where the floor is walked on and furniture was dragged about: from the Corridor behind the sofa to the east, before the fire and round the armchairs. */
function traffic(p: Vec2) {
  const bend = vec2(p.x, p.y.negate().add(lodge.tunnelZ - lodge.center[1]))
  const track = bend.min(0).length().add(bend.x.min(bend.y).max(0)).smoothstep(0.3, 2.3).oneMinus()
  const [x, , z] = interior.armchairs[0].position
  const dragged = vec2(p.x.abs().sub(x), p.y.sub(z)).length().smoothstep(0.57, 1.33).oneMinus()
  return track.max(fireside(p)).max(dragged.mul(0.84))
}
/** The pits burned by the occasional spark that got past the fire’s guard. */
const sparks: WoodMarks = () => {
  const {pixel, point: p} = floorPlane(lodge.center)
  const {local, roll} = tileAt(turn(p, -0.37), 0.123)
  const landing = local.add(vec2(roll(1), roll(2)).sub(0.5).mul(0.085)).mul(vec2(0.78, 1.1))
  const radius = roll(3).pow2().mul(0.006).add(0.0016)
  const burn = landing.length().div(radius).smoothstep(0.43, 1.76).oneMinus().mul(visibleDetail(pixel, radius.mul(5))).mul(fireside(p).sub(roll(4)).smoothstep(0.14, 0.67))
  return {
    relief: burn.mul(-0.0006),
    roughness: burn.mul(0.25),
    shade: float(1).sub(burn.mul(0.85)),
  }
}
/** What years of boots and fires left on the Lodge’s boards. */
const worn: WoodMarks = face => layerMarks(scuffs({wear: traffic(floorPlane(lodge.center).point)}), sparks)(face)
let shared: PlankFloorMaterial | undefined

/**
 * The page’s one floor of the Lodge: wide, oiled oak boards, burnished by years of boots, lit only by indoor lights and mirroring nothing in any graphics mode, which its threshold and the Bastion’s timber continue board for board. It lives as long as the page: borrow it, never dispose it.
 */
export function lodgeFloor() {
  return shared ??= lightIndoors(new PlankFloorMaterial(lodgeFloorboards, false, lodgeFloorOil, worn))
}
