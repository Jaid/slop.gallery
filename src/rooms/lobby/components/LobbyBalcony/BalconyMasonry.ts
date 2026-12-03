import type {BufferGeometry} from 'three/webgpu'

import {BoxGeometry, ExtrudeGeometry, Shape} from 'three/webgpu'

import floorSlabGeometry from '#src/lib/gallery/floorSlabGeometry.ts'
import lobby from '#src/lib/gallery/lobby.ts'
import {balconyEdge, lobbyBalcony} from '#src/lib/gallery/lobbyBalcony.ts'
import lobbyVault, {shoulder, vaultRibs} from '#src/lib/gallery/lobbyVault.ts'
import {mergeParts} from '#src/lib/geometry.ts'

import pictureFillets from './pictureFillets.ts'

const block = (width: number, height: number, depth: number, x: number, y: number, z: number) => {
  const box = new BoxGeometry(width, height, depth)
  return box.translate(x, y, z)
}
/** how far a bracket reaches from the wall’s face, stopping short of the deck’s edge */
const nose = lobbyVault.halfSpan - lobbyBalcony.innerX - 0.18
/** A scrolled stone haunch, in section from the wall out to the soffit of the deck, along +x. Its profile was drawn for a nose of 2.37 m and scales with the overhang. */
function consoleBracket() {
  const k = nose / 2.37
  const section = new Shape
  section.moveTo(0, 0)
  section.lineTo(nose, 0)
  section.lineTo(nose, -0.085)
  section.bezierCurveTo(nose - 0.05 * k, -0.25, 0.96 * k, -0.09, 0.66 * k, -0.3)
  section.bezierCurveTo(0.48 * k, -0.43, 0.43 * k, -0.51, 0, -0.51)
  section.closePath()
  const bracket = new ExtrudeGeometry(section, {
    depth: 0.22,
    bevelEnabled: false,
    curveSegments: 8,
  })
  return bracket.translate(0, 0, -0.11)
}
/** A course of the given section along the deck’s inner edge, standing `out` meters proud of it, its middle `drop` meters under the deck’s top. */
function edgeCourse(out: number, height: number, drop: number) {
  const outline = [...balconyEdge(0), ...balconyEdge(-out).toReversed()]
  return floorSlabGeometry(outline, lobbyBalcony.floorY - drop - height / 2, height)
}
/** where brackets carry the south walk: clear of the Antechamber doorway’s casing and of the clipped corners */
const southBrackets = [2.5, 4.1].flatMap(x => [-x, x])

/** All the stonework in museum meters, merged per finish. The carved courses, brackets and piers share their render mesh with collision; the deck has convex hulls of its own. */
export default class BalconyMasonry {
  readonly carving: BufferGeometry
  readonly deck: BufferGeometry
  readonly fillets = pictureFillets()

  constructor() {
    const {floorY, soffitY, outline, upperFace} = lobbyBalcony
    const thickness = floorY - soffitY
    const {halfSpan: face, halfLength} = lobbyVault
    const middleZ = (lobby.southZ + lobby.northZ) / 2
    this.deck = floorSlabGeometry(outline, soffitY, thickness)
    const carving: Array<BufferGeometry> = []
    const bracket = consoleBracket()
    const piers = vaultRibs().filter(rib => !rib.wallArch)
    const capY = shoulder.y - 0.084
    const shaftTop = capY - 0.12
    const shaftFoot = floorY + lobbyBalcony.skirting
    for (const side of [-1, 1]) {
      for (const {z} of piers) {
        const at = middleZ + z
        // The brackets stand on the ground floor’s wall faces, the piers on the picture walls a meter further out.
        carving.push(bracket.clone().rotateY(side === 1 ? Math.PI : 0).translate(side * face, soffitY, at))
        carving.push(block(0.064, shaftTop - shaftFoot, 0.18, side * (upperFace - 0.032), (shaftFoot + shaftTop) / 2, at))
        carving.push(block(0.112, 0.12, 0.29, side * (upperFace - 0.056), capY - 0.06, at))
      }
      carving.push(block(0.166, 0.084, 2 * halfLength, side * (upperFace - 0.083), shoulder.y - 0.042, middleZ))
    }
    // The south walk rests on brackets from the wall over the Antechamber doorway.
    for (const x of southBrackets) {
      carving.push(bracket.clone().rotateY(Math.PI / 2).translate(x, soffitY, middleZ + halfLength))
    }
    bracket.dispose()
    // Two stepped courses beneath the lip catch the light even from the floor below. They turn the clipped corners with the edge.
    for (const [out, h, drop] of [[0.055, 0.072, 0.061], [0.031, 0.045, 0.286]]) {
      carving.push(edgeCourse(out, h, drop))
    }
    this.carving = mergeParts(carving)
  }

  dispose() {
    this.carving.dispose()
    this.deck.dispose()
    this.fillets.dispose()
  }
}
