import type {BufferGeometry} from 'three/webgpu'

import {BoxGeometry, ExtrudeGeometry, Shape} from 'three/webgpu'

import {balconyGuardLine, lobbyBalcony} from '#src/lib/gallery/lobbyBalcony.ts'
import panelGuard from '#src/lib/gallery/railings/panelGuard.ts'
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

/** The entire balcony guard in two draws. Its straight runs and the short ones across the clipped corners share mitered rails and a single post at each turn. The two meshes are also the collision surfaces, including the open spaces between the spokes. */
export default class BalconyIronwork {
  readonly bronze: BufferGeometry
  readonly iron: BufferGeometry

  constructor() {
    const {floorY, guard: {height}} = lobbyBalcony
    const fan = fanlight()
    const {frame, handrail, panels} = panelGuard({
      floorY,
      height,
      line: balconyGuardLine(),
      panel: fan,
    })
    fan.dispose()
    this.iron = mergeParts([...frame, ...panels])
    this.bronze = mergeParts(handrail)
  }

  dispose() {
    this.iron.dispose()
    this.bronze.dispose()
  }
}
