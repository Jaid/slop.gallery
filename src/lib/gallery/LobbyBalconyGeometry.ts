import type {BufferGeometry} from 'three/webgpu'

import {BoxGeometry, ExtrudeGeometry, Shape} from 'three/webgpu'

import {mergeParts} from '../geometry.ts'
import {colliderGeometry} from './architecture.ts'
import {wallFace} from './architectureDimensions.ts'
import floorSlabGeometry from './floorSlabGeometry.ts'
import lobby from './lobby.ts'
import {balconyPiers, balconyWell, lobbyBalcony} from './lobbyBalcony.ts'
import lobbyVault, {lobbyShoulder} from './lobbyVault.ts'

const {floorY, guardHeight, thickness, pierWidth} = lobbyBalcony
const halfWidth = lobby.width / 2
const halfDepth = (lobby.southZ - lobby.northZ) / 2
const outline = [[-halfWidth, -halfDepth], [halfWidth, -halfDepth], [halfWidth, halfDepth], [-halfWidth, halfDepth]] as const
const underside = floorY - thickness
const railOffset = 0.12
const railHalfWidth = 0.051
const railFoot = 0.074
const railCap = 0.076
const railLine = balconyWell(railOffset)
const band = (inner: number, outer: number, bottom: number, depth: number) => floorSlabGeometry(balconyWell(outer), bottom, depth, [balconyWell(inner)])
/** A single slab, with honed paving above and dressed stone at the edge and below. */
function balconyDeck() {
  const deck = floorSlabGeometry(outline, underside, thickness, [balconyWell()])
  const normals = deck.getAttribute('normal')
  deck.clearGroups()
  let start = 0
  let material = 0
  for (let i = 0; i <= normals.count; i += 3) {
    const next = i === normals.count ? -1 : (normals.getY(i) > 0.5 ? 1 : 0)
    if (!(next !== material)) {
      continue
    }
    if (i > start) {
      deck.addGroup(start, i - start, material)
    }
    start = i
    material = next
  }
  return deck
}
/** A shallow stone corbel directly under each pilaster, set just into the deck and the wall. */
function corbel(side: number, face: number, z: number) {
  const shape = new Shape
  shape.moveTo(side * 0.022, -0.82)
  shape.lineTo(side * -0.12, -0.82)
  shape.bezierCurveTo(side * -0.32, -0.81, side * -0.34, -0.45, side * -0.85, -0.29)
  shape.quadraticCurveTo(side * -1.02, -0.24, side * -1.18, -0.12)
  shape.lineTo(side * -1.18, 0.012)
  shape.lineTo(side * 0.022, 0.012)
  shape.closePath()
  const stone = new ExtrudeGeometry(shape, {
    depth: pierWidth + 0.08,
    bevelEnabled: false,
    curveSegments: 7,
  })
  return stone.translate(face, underside, z - (pierWidth + 0.08) / 2)
}

/** A thin stone deck around the open well, a continuous bronze guard and upright pilasters between the hanging bays. */
export default class LobbyBalconyGeometry {
  readonly deck = balconyDeck()
  readonly deckCollision = colliderGeometry(this.deck)
  readonly guardCollision
  readonly ironwork
  readonly railCap
  readonly trim

  constructor() {
    // The guard is the same width in physics as its handrail. Treat the strip below the handrail as solid:
    // the bars are close enough that even an orb can’t fit between them.
    const inner = railOffset - railHalfWidth
    const outer = railOffset + railHalfWidth
    const guard = band(inner, outer, floorY, guardHeight)
    this.guardCollision = colliderGeometry(guard)
    guard.dispose()
    this.railCap = band(inner, outer, floorY + guardHeight - railCap, railCap)
    const iron: Array<BufferGeometry> = [band(inner, outer, floorY, railFoot), band(-0.02, 0.022, floorY - 0.19, 0.039)]
    const picketHeight = guardHeight - railCap - railFoot
    for (const [i, [x, z]] of railLine.entries()) {
      const [x2, z2] = railLine[(i + 1) % railLine.length]
      const dx = x2 - x
      const dz = z2 - z
      const length = Math.hypot(dx, dz)
      const count = Math.ceil(length / 0.192)
      const yaw = Math.atan2(-dz, dx)
      for (let j = 0; j < count; j++) {
        const t = j / count
        const heavy = j % 8 === 0
        const body = new BoxGeometry(heavy ? 0.056 : 0.025, picketHeight, heavy ? 0.066 : 0.027)
        iron.push(body.rotateY(j === 0 ? 0 : yaw).translate(x + t * dx, floorY + railFoot + picketHeight / 2, z + t * dz))
      }
    }
    this.ironwork = mergeParts(iron)
    const head = lobbyShoulder.innerY
    const trim: Array<BufferGeometry> = []
    for (const side of [-1, 1]) {
      const face = side * lobbyVault.halfSpan
      const strip = (bottom: number, height: number, proud: number, width: number, z = 0) => {
        const block = new BoxGeometry(proud, height, width)
        trim.push(block.translate(face - side * proud / 2, bottom + height / 2, z))
      }
      const length = lobbyVault.halfLength * 2
      strip(floorY, 0.17, 0.047, length)
      strip(floorY + 0.17, 0.038, 0.068, length)
      strip(head - 0.23, 0.04, 0.058, length)
      strip(head - 0.19, 0.19, 0.095, length)
      const shaftBottom = floorY + 0.208
      const shaftTop = head - 0.23
      for (const z of balconyPiers) {
        strip(shaftBottom, 0.1, 0.103, pierWidth, z)
        strip(shaftBottom + 0.1, shaftTop - shaftBottom - 0.215, 0.073, pierWidth - 0.07, z)
        strip(shaftTop - 0.115, 0.115, 0.103, pierWidth, z)
        trim.push(corbel(side, face, z))
      }
    }
    // A flat threshold hides the joint with the Hallway without adding a step to the route.
    const sill = new BoxGeometry(lobbyBalcony.entrance.width, 0.008, wallFace * 2 + 0.05)
    trim.push(sill.translate(lobbyBalcony.entrance.x, floorY - 0.003, halfDepth))
    this.trim = mergeParts(trim)
  }

  dispose() {
    for (const part of [this.deck, this.ironwork, this.railCap, this.trim]) {
      part.dispose()
    }
  }
}
