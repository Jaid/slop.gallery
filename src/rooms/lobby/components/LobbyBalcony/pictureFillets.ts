import {ExtrudeGeometry, Path, Shape, Vector2} from 'three/webgpu'

import lobby from '#src/lib/gallery/lobby.ts'
import {lobbyBalcony} from '#src/lib/gallery/lobbyBalcony.ts'
import {shoulder, vaultBays} from '#src/lib/gallery/lobbyVault.ts'
import {salonMezzanineDoor} from '#src/lib/gallery/salonMezzanine.ts'
import {insetPolygon, mergeParts} from '#src/lib/geometry.ts'

/** A narrow plaster bead with clipped corners around each hanging field. The centers stay bare even in the empty bays, and the bay with the doorway onto the Salon’s mezzanine has none. Its relief is only 9 mm, short of the back of a frame hung anywhere on the wall. */
export default function pictureFillets() {
  const middleZ = (lobby.southZ + lobby.northZ) / 2
  const low = lobbyBalcony.floorY + 0.32
  const high = shoulder.y - 0.21
  const cut = 0.19
  return mergeParts(vaultBays().flatMap(([north, south], bay) => {
    const w = (south - north) / 2
    const corners = [[-w + cut, low], [w - cut, low], [w, low + cut], [w, high - cut], [w - cut, high], [-w + cut, high], [-w, high - cut], [-w, low + cut]] as const
    const shape = new Shape(corners.map(([x, y]) => new Vector2(x, y)))
    shape.holes.push(new Path(insetPolygon(corners, 0.032).map(([x, y]) => new Vector2(x, y))))
    const bead = new ExtrudeGeometry(shape, {
      depth: 0.007,
      bevelEnabled: true,
      bevelSize: 0.004,
      bevelThickness: 0.002,
      bevelSegments: 1,
    })
    const sides = bay === salonMezzanineDoor.bay ? [-1] : [-1, 1]
    return sides.map((side, index) => (index < sides.length - 1 ? bead.clone() : bead).rotateY(-side * Math.PI / 2).translate(side * lobbyBalcony.upperFace, 0, middleZ + (north + south) / 2))
  }))
}
