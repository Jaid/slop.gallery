import hsl from 'okhsl'
import {float, mix, normalWorldGeometry, positionWorld, select, vec2, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import CorridorOakMaterial from '../../materials/CorridorOakMaterial.ts'
import {inside, line, worldNormalToView} from '../../materials/filters.ts'
import {lightIndoors} from '../../materials/lights/index.ts'
import {orientedBoards} from '../../materials/planks.ts'
import corridor, {corridorHall} from '../corridor.ts'
import {terminalDepth} from './hallFraming.ts'

const at = positionWorld.sub(vec3(corridor.center[0], corridor.floorY, corridor.center[1]))
const downHall = vec3(0, 0, 1)
const up = vec3(0, 1, 0)
function lining() {
  const material = new MeshStandardNodeMaterial({envMapIntensity: 0.18})
  const n = normalWorldGeometry
  const upright = n.y.abs().lessThan(0.1)
  // Matchboarding stands upright below the eaves. Long strakes run along the facets of the roof like the planking of a hull.
  const along = select(upright, up, downHall)
  const across = select(upright, vec3(n.z, 0, n.x.negate()), vec3(n.y.negate(), n.x, 0))
  const boards = orientedBoards({
    width: 0.158,
    length: [2.4, 4.6],
    knots: 0.23,
    seed: 8,
    bevel: 0.0045,
    seam: 0.0025,
    colors: {
      dark: hsl.integer(47, 42, 27),
      light: hsl.integer(60, 49, 51),
      ring: hsl.integer(48, 47, 18),
      seam: hsl.integer(45, 37, 10),
    },
  }, 0.71, at, along, across)
  // A darker dado below the chair rail.
  material.colorNode = boards.color.mul(mix(vec3(0.58, 0.48, 0.4), vec3(1), at.y.smoothstep(0.96, 1.02)))
  material.roughnessNode = boards.roughness
  material.normalNode = worldNormalToView(boards.normal)
  return material
}
function parquet() {
  const material = new MeshStandardNodeMaterial({envMapIntensity: 0.32})
  const x = at.x
  const u = x.abs()
  const field = 1.39
  const border = u.greaterThan(field)
  const angle = Math.PI / 6
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  // Cross-grain threshold boards terminate the floor under the two end bents.
  const end = positionWorld.z.sub(corridorHall.north).min(float(corridorHall.south).sub(positionWorld.z)).sub(terminalDepth)
  const threshold = end.lessThan(0)
  const lights = corridorHall.lanterns
  const dz = [lights.lantern_window, lights.lantern_middle, lights.lantern_outer].map(({light}) => positionWorld.z.sub(light[2])).reduce((a, b) => select(a.abs().lessThan(b.abs()), a, b))
  // Fold into the nearest of eight compass points with dot products, without a polar singularity at the star’s center.
  const v = dz.abs()
  const sx = select(x.lessThan(0), float(-1), float(1))
  const sz = select(dz.lessThan(0), float(-1), float(1))
  const diagonal = u.add(v).mul(Math.SQRT1_2).greaterThan(u.max(v))
  const ray = select(diagonal, vec2(sx, sz).mul(Math.SQRT1_2), select(u.greaterThan(v), vec2(sx, 0), vec2(0, sz)))
  const radial = vec2(x, dz).dot(ray)
  const lateral = dz.mul(ray.x).sub(x.mul(ray.y))
  const disk = radial.lessThan(0.43)
  // Mirror the cut, not just the color: the fibers and the shoulders of the joints turn together.
  const chevron = vec3(sx.mul(cos), 0, sin)
  const fieldAxis = select(threshold, vec3(1, 0, 0), select(border, downHall, chevron))
  const along = select(disk, vec3(ray.x, 0, ray.y), fieldAxis)
  const reflected = x.lessThan(0).and(border.not()).and(threshold.not()).and(disk.not())
  const across = vec3(along.z.negate(), 0, along.x).mul(select(reflected, float(-1), float(1)))
  // Opposite courses meet point to point but are cut from different parts of the stock.
  const plankPosition = at.add(along.mul(select(reflected, float(1.83), float(0))))
  const boards = orientedBoards({
    width: 0.224,
    length: [2.2, 3.8],
    knots: 0.1,
    seed: 17,
    bevel: 0.0025,
    seam: 0.0016,
    colors: {
      dark: hsl.integer(51, 53, 32),
      light: hsl.integer(64, 54, 57),
      ring: hsl.integer(50, 48, 21),
      seam: hsl.integer(50, 41, 12),
    },
  }, 0.53, plankPosition, along, across)
  const walnut = vec3(0.46, 0.32, 0.25)
  const edge = u.sub(field)
  const timber = boards.color.mul(mix(vec3(1), walnut, inside(edge.negate()).max(inside(end))))
  const stringing = line(edge.sub(0.025), 0.008).max(line(edge.sub(0.065), 0.0035)).mul(inside(end.negate())).max(line(end.add(0.026), 0.006))
  let surface = mix(timber, boards.color.mul(vec3(1.34, 1.43, 1.5)), stringing)
  surface = surface.mul(line(x, 0.002).mul(inside(end.negate())).mul(-0.45).add(1))
  // Three flush marquetry roses. Each point is two triangular slips of light and smoked wood; the octagonal surround and its fine stringing are cut into the same slab, not decals above it.
  const rim = radial.sub(0.43)
  const tip = select(diagonal, float(0.24), float(0.35))
  const star = inside(radial.add(lateral.abs().mul(tip.sub(0.091).div(0.038))).sub(tip))
  const figured = boards.face
  const slips = mix(figured.mul(vec3(0.65, 0.44, 0.3)), figured.mul(vec3(1.75, 1.8, 1.72)), inside(lateral))
  const rose = mix(figured.mul(walnut), slips, star)
  surface = mix(surface, rose, inside(rim))
  surface = mix(surface, figured.mul(1.55), line(rim.add(0.018), 0.006))
  material.colorNode = surface
  material.roughnessNode = boards.roughness
  material.normalNode = worldNormalToView(mix(boards.normal, normalWorldGeometry, inside(rim)).normalize())
  return material
}

/** Woodwork in the long shaft only, all lit by the gallery’s indoor lights. */
export default class HallMaterials {
  readonly boarding = lightIndoors(lining())
  readonly floor = lightIndoors(parquet())
  readonly oak = lightIndoors(new CorridorOakMaterial)

  dispose() {
    this.boarding.dispose()
    this.floor.dispose()
    this.oak.dispose()
  }
}
