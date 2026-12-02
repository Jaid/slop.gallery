import type {BufferGeometry} from 'three/webgpu'

import {BoxGeometry, ExtrudeGeometry, Shape, Vector3} from 'three/webgpu'

import {wallFace} from '#src/lib/gallery/architectureDimensions.ts'
import lobby from '#src/lib/gallery/lobby.ts'
import {lobbyBalcony} from '#src/lib/gallery/lobbyBalcony.ts'
import PolylineTubeGeometry from '#src/lib/gallery/railings/PolylineTubeGeometry.ts'
import {mergeParts} from '#src/lib/geometry.ts'

/** A sunrise in each panel: two cast half-hoops joined by five flat spokes, seen in silhouette from the floor below. Drawn in the xy plane with its foot at the origin. */
function fanlight() {
  const parts: Array<BufferGeometry> = []
  for (const [radius, band] of [[0.65, 0.027], [0.19, 0.032]]) {
    const hoop = new Shape
    hoop.absarc(0, 0, radius + band / 2, 0, Math.PI)
    hoop.absarc(0, 0, radius - band / 2, Math.PI, 0, true)
    const arc = new ExtrudeGeometry(hoop, {
      depth: 0.024,
      curveSegments: 10,
      bevelEnabled: false,
    })
    parts.push(arc.translate(0, 0, -0.012))
  }
  for (let spoke = 1; spoke <= 5; spoke++) {
    const bar = new BoxGeometry(0.022, 0.46, 0.021)
    parts.push(bar.translate(0, 0.42, 0).rotateZ(spoke * Math.PI / 6 - Math.PI / 2))
  }
  return mergeParts(parts)
}

/** The entire balcony guard in two draws. Three straight runs share mitered rails and a single post at each turn. The two meshes are also the collision surfaces, including the open spaces between the spokes. */
export default class BalconyIronwork {
  readonly bronze: BufferGeometry
  readonly iron: BufferGeometry

  constructor() {
    const {floorY, innerX, innerZ} = lobbyBalcony
    const x = innerX + 0.12
    const z = innerZ - 0.12
    const end = lobby.southZ - wallFace
    const foot = 0.14
    const height = 1.04
    const path = [[x, end], [x, z], [-x, z], [-x, end]]
    const rail = (y: number, radius: number) => new PolylineTubeGeometry(path.map(([px, pz]) => new Vector3(px, floorY + y, pz)), radius, 10)
    const iron: Array<BufferGeometry> = [rail(foot, 0.031), rail(foot + 0.67, 0.026)]
    const bronze: Array<BufferGeometry> = [rail(height, 0.049)]
    const fan = fanlight()
    for (let i = 1; i < path.length; i++) {
      const [x0, z0] = path[i - 1]
      const [x1, z1] = path[i]
      const dx = x1 - x0
      const dz = z1 - z0
      const length = Math.hypot(dx, dz)
      const angle = Math.atan2(-dz, dx)
      const count = Math.round(length / 1.9)
      // Ends die into the south wall; posts stand at both turns and at every panel joint in between.
      for (let j = 0; j < count; j++) {
        const f = j / count
        const px = x0 + dx * f
        const pz = z0 + dz * f
        if (i > 1 || j > 0) {
          const post = new BoxGeometry(0.064, height, 0.064)
          const shoe = new BoxGeometry(0.135, 0.088, 0.135)
          const collar = new BoxGeometry(0.084, 0.046, 0.084)
          iron.push(post.translate(px, floorY + height / 2, pz), shoe.translate(px, floorY + 0.044, pz))
          bronze.push(collar.translate(px, floorY + 0.95, pz))
        }
        const midX = px + dx / (2 * count)
        const midZ = pz + dz / (2 * count)
        iron.push(fan.clone().rotateY(angle).translate(midX, floorY + foot, midZ))
        // A short neck ties each arch up to the handrail.
        const neck = new BoxGeometry(0.028, height - foot - 0.67, 0.028)
        iron.push(neck.translate(midX, floorY + (height + foot + 0.67) / 2, midZ))
      }
    }
    fan.dispose()
    this.iron = mergeParts(iron)
    this.bronze = mergeParts(bronze)
  }

  dispose() {
    this.iron.dispose()
    this.bronze.dispose()
  }
}
