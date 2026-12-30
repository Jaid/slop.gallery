import type {LightingModelDirectInput, Node, NodeBuilder} from 'three/webgpu'

import {atan, cameraWorldMatrix, float, normalWorldGeometry, positionWorld, select, texture, vec2} from 'three/tsl'
import {DirectionalLightNode, MeshStandardNodeMaterial, PhysicalLightingModel} from 'three/webgpu'

import lobby from '../../gallery/lobby.ts'
import lowerGallery, {oculusApproach, oculusTowerRadius, tunnelDiagonalEast, tunnelDiagonalHeading} from '../../gallery/lowerGallery.ts'
import oculusApse from '../../gallery/oculusApse.ts'
import oculusTower, {towerBridge} from '../../gallery/oculusTower.ts'
import {renderShadows} from '../../rendering/graphicsMode.ts'
import mineralNoise from './mineralNoise.ts'

export type Float = Node<'float'>
export type Point = Node<'vec2'>

const {oculus, tunnel} = lowerGallery
const n = normalWorldGeometry

/** Distance in meters to the closest division of a ruler, either side of zero. */
export const divisions = (x: Float, pitch: number) => x.div(pitch).add(0.5).fract().sub(0.5).abs().mul(pitch)
/** the pitch of the form ties in the walls, in meters */
export const tie = 0.63
/** what the round tower measures round in the walls’ run, a whole number of ties */
const towerTurn = 19 * tie
/** Turn the sampling axes between octaves. */
export const turn = (p: Point) => vec2(p.dot(vec2(0.8, 0.6)), p.dot(vec2(-0.6, 0.8)))

/**
 * Run along the walls. A single projection like x + z would stretch a joint to infinity and double it back on the round tower, the apse and some of the flared ends.
 *
 * On the tower allow {@link towerTurn} for the full turn, with the closing joint under the bridge. On the quarter turns into and out of the ramps use opposing diagonals. Each is transverse to the entire bend and still advances one meter per meter along either straight.
 */
function wallRun(plan: Point, passage: Point) {
  const {x, y: z} = plan
  const across = x.abs()
  const side = x.sign()
  const core = oculusTowerRadius + 0.1
  const tower = atan(x, z).mul(towerTurn / (2 * Math.PI))
  const advance = positionWorld.z.sub(oculusApproach.northZ)
  const ramp = x.sub(advance.mul(side))
  const landing = x.add(advance.mul(side))
  // Along the two bridges to the side doors: keep advancing as the mouths flare out, north and south alike.
  const bridge = x.add(z.abs().sub(towerBridge.width / 2).mul(side)).add(z.sign().mul(12))
  const high = positionWorld.y.greaterThan(oculusTower.floorY + oculusTower.height - towerBridge.thickness - 0.01)
  const approach = z.lessThan(-core).and(across.lessThan(core))
  const round = across.max(z.abs()).lessThanEqual(core)
  const crossing = high.and(z.abs().lessThan(towerBridge.mouthWidth / 2))
  const inside = select(round, tower, select(approach, ramp, select(crossing, bridge, landing)))
  // Measure from the center of the apse, round its shoulders and into both side walls. The crown itself is almost straight.
  const shoulder = oculusApse.arcs[2]
  const start = shoulder.center[0] - lobby.opening.center[0]
  const rise = positionWorld.z.sub(oculusApse.northZ)
  const arc = atan(across.sub(start).max(0), rise.negate().max(0.001))
  // The jambs of the openings through both side walls carry the run on into their depth.
  const jamb = select(rise.greaterThan(0.05).and(n.z.abs().greaterThan(n.x.abs())), across.sub(oculus.size[0] / 2), float(0))
  const apse = across.min(start).add(arc.mul(shoulder.radius)).add(rise.max(0)).add(jamb).mul(side)
  const perimeter = across.greaterThan(oculus.size[0] / 2 - 0.5).or(rise.lessThan(0))
  const south = positionWorld.z.greaterThan(tunnel.northZ - 0.5).and(n.z.abs().greaterThan(0.7))
  // Offset by whole panels to give opposing faces and the thin rim around the glass independent cuts.
  const rim = select(n.x.abs().greaterThan(n.z.abs()), z, x).add(48)
  const back = select(south, x.add(36), select(perimeter, apse, inside))
  const opening = positionWorld.y.greaterThan(oculus.ceiling.topY - oculus.ceiling.thickness - 0.01).and(perimeter.not())
  const room = select(opening, rim, back)
  // On the display cases work in the passage’s frame, not the gallery’s. Reverse direction on the opposite wall so the panels never match across the aisle.
  const along = n.xz.dot(vec2(...tunnelDiagonalEast))
  const straight = select(along.abs().greaterThan(0.7), passage.y.mul(along.sign()).add(24), passage.x)
  return select(positionWorld.z.greaterThan(tunnel.northZ).or(across.greaterThan(oculus.size[0] / 2 + 0.2)), straight, room)
}
/** The one finish shared by the Oculus and the Exhibition, including the CSG ground where the same draw contains ramps, walls and soffits. */
export default abstract class OculusMaterial extends MeshStandardNodeMaterial {
  protected readonly floor = n.y.greaterThan(0.65).toVar()
  /** Meters along and up walls, across and along decks. */
  protected readonly p: Point
  protected readonly pixel: Float
  /** In the floor plan, measured from the axis of the light well. */
  protected readonly plan = positionWorld.xz.sub(vec2(...lobby.opening.center)).toVar()
  /** distance to where the Exhibition’s passage takes over with a frame of its own, for a construction joint to hide the change in */
  protected readonly threshold = positionWorld.z.sub(tunnel.northZ).abs().toVar()
  protected readonly wall = n.y.abs().lessThanEqual(0.65).toVar()
  protected readonly width: Point
  private readonly table = mineralNoise()

  constructor(name: string) {
    super({
      name,
      envMapIntensity: 0.13,
    })
    const offset = positionWorld.xz.sub(vec2(tunnel.northX, tunnel.northBendZ))
    const diagonal = vec2(offset.dot(vec2(...tunnelDiagonalEast)), offset.dot(vec2(...tunnelDiagonalHeading)))
    // Keep the joints square to the long sloping run between the displays.
    const passage = select(positionWorld.z.greaterThan(tunnel.northZ), diagonal, this.plan).toVar()
    const run = wallRun(this.plan, passage)
    const elevation = positionWorld.y.sub(oculus.floorY)
    this.p = select(this.wall, vec2(run, elevation), passage).toVar()
    this.width = this.p.fwidth().max(0.00001).toVar()
    this.pixel = this.width.x.max(this.width.y).toVar()
    // Less of the hemisphere reaches the foot of the shaft and the recesses away from the glass.
    const overhead = this.plan.length().smoothstep(2, 13).oneMinus()
    this.aoNode = overhead.mul(0.24).add(elevation.smoothstep(0, 7).mul(0.2)).add(0.56)
  }

  override dispose() {
    this.table.dispose()
    super.dispose()
  }

  /** Two clouds and two grains, signed. At a rate of 1, each grain is 1/256 m across. */
  protected noise(at: Point) {
    return texture(this.table, at).sub(0.5)
  }

  override setupLightingModel() {
    return renderShadows ? super.setupLightingModel() : new WellLighting
  }
}

/** Without shadow maps even the floor under a solid slab would see the full sun. Limit just this material’s directional response to a soft projection of the Lobby glass. */
class WellLighting extends PhysicalLightingModel {
  override direct(input: LightingModelDirectInput, builder: NodeBuilder) {
    if (!(input.lightNode instanceof DirectionalLightNode)) {
      super.direct(input, builder)
      return
    }
    const sun = cameraWorldMatrix.transformDirection(input.lightDirection as Node<'vec3'>)
    const ray = sun.xz.div(sun.y.max(0.01))
    const atGlass = positionWorld.xz.sub(ray.mul(positionWorld.y)).sub(vec2(...lobby.opening.center))
    const edge = atGlass.abs().sub(vec2(...lobby.opening.size).mul(0.5))
    const glazing = edge.x.max(edge.y).smoothstep(-1.1, 0.6).oneMinus()
    super.direct({
      ...input,
      lightColor: (input.lightColor as Node<'vec3'>).mul(glazing.mul(0.55)),
    }, builder)
  }
}

export {bandBy as band} from '../walls/localWallPlane.ts'
