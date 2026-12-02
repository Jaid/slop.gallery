import type {BufferGeometry} from 'three/webgpu'

import {BoxGeometry, ExtrudeGeometry, Shape} from 'three/webgpu'

import {wallFace} from '#src/lib/gallery/architectureDimensions.ts'
import lobby from '#src/lib/gallery/lobby.ts'
import {lobbyBalcony} from '#src/lib/gallery/lobbyBalcony.ts'
import lobbyVault, {shoulder, vaultRibs} from '#src/lib/gallery/lobbyVault.ts'
import {mergeParts} from '#src/lib/geometry.ts'

import pictureFillets from './pictureFillets.ts'

const block = (width: number, height: number, depth: number, x: number, y: number, z: number) => {
  const box = new BoxGeometry(width, height, depth)
  return box.translate(x, y, z)
}
/** A scrolled stone haunch, in section from the wall out to the soffit of the deck. */
function consoleBracket() {
  const nose = lobbyBalcony.width - 0.18
  const section = new Shape
  section.moveTo(0, 0)
  section.lineTo(nose, 0)
  section.lineTo(nose, -0.085)
  section.bezierCurveTo(nose - 0.05, -0.25, 0.96, -0.09, 0.66, -0.3)
  section.bezierCurveTo(0.48, -0.43, 0.43, -0.51, 0, -0.51)
  section.closePath()
  const bracket = new ExtrudeGeometry(section, {
    depth: 0.22,
    bevelEnabled: false,
    curveSegments: 8,
  })
  return bracket.translate(0, 0, -0.11)
}

/** All the stonework in museum meters, merged per finish. The carved courses, brackets and piers share their render mesh with collision; the plain deck only needs its three cuboids. */
export default class BalconyMasonry {
  readonly carving: BufferGeometry
  readonly deck: BufferGeometry
  readonly fillets = pictureFillets()

  constructor() {
    const {floorY, soffitY, innerX, innerZ, slabs} = lobbyBalcony
    const thickness = floorY - soffitY
    const {halfSpan: face, halfLength} = lobbyVault
    const middleZ = (lobby.southZ + lobby.northZ) / 2
    this.deck = mergeParts(slabs.map(({center: [x, z], size: [w, d]}) => block(w, thickness, d, x, floorY - thickness / 2, z)))
    // Where neither side deck runs, just the thickness of the south wall carries on to its upper story.
    const carving: Array<BufferGeometry> = [block(innerX * 2, thickness, wallFace, 0, floorY - thickness / 2, lobby.southZ - wallFace / 2)]
    const bracket = consoleBracket()
    const piers = vaultRibs().filter(rib => !rib.wallArch)
    const capY = shoulder.y - 0.084
    const shaftTop = capY - 0.12
    const shaftFoot = floorY + lobbyBalcony.skirting
    for (const side of [-1, 1]) {
      for (const {z} of piers) {
        const at = middleZ + z
        carving.push(bracket.clone().rotateY(side === 1 ? Math.PI : 0).translate(side * face, soffitY, at))
        carving.push(block(0.064, shaftTop - shaftFoot, 0.18, side * (face - 0.032), (shaftFoot + shaftTop) / 2, at))
        carving.push(block(0.112, 0.12, 0.29, side * (face - 0.056), capY - 0.06, at))
      }
      carving.push(block(0.166, 0.084, 2 * halfLength, side * (face - 0.083), shoulder.y - 0.042, middleZ))
    }
    bracket.dispose()
    // Two stepped courses beneath the lip catch the light even from the floor below. Each turns the corner under the rose.
    for (const [out, h, drop] of [[0.055, 0.072, 0.061], [0.031, 0.045, 0.286]]) {
      carving.push(block(2 * innerX, h, out, 0, floorY - drop, innerZ + out / 2))
      for (const side of [-1, 1]) {
        carving.push(block(out, h, lobby.southZ - innerZ - out, side * (innerX - out / 2), floorY - drop, (lobby.southZ + innerZ + out) / 2))
      }
    }
    this.carving = mergeParts(carving)
  }

  dispose() {
    this.carving.dispose()
    this.deck.dispose()
    this.fillets.dispose()
  }
}
