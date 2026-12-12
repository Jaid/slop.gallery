import type {BufferGeometry} from 'three/webgpu'

import {ExtrudeGeometry, Float32BufferAttribute, BufferGeometry as Geometry, IcosahedronGeometry, Path, Shape, Vector3} from 'three/webgpu'

import {mergeParts} from '../../geometry.ts'
import lowerGallery from '../lowerGallery.ts'
import {moonfallCrater} from './config.ts'
import {craterSurface} from './CraterSurface.ts'
import {craterTerrain} from './CraterTerrain.ts'
import {ejectaBlocks} from './ejecta.ts'

/** A true circular opening, rough impact bowl and scattered angular ejecta. */
export default class CraterGeometry {
  readonly floor: BufferGeometry
  readonly rocks: BufferGeometry
  readonly terrain: BufferGeometry

  constructor() {
    const {radius, rimSegments} = moonfallCrater
    const [width, depth] = lowerGallery.moonfall.size
    const outline = new Shape
    outline.moveTo(-width / 2, -depth / 2)
    outline.lineTo(width / 2, -depth / 2)
    outline.lineTo(width / 2, depth / 2)
    outline.lineTo(-width / 2, depth / 2)
    outline.closePath()
    const hole = new Path
    hole.absarc(0, 0, radius, 0, Math.PI * 2, true)
    outline.holes.push(hole)
    const floorSlab = new ExtrudeGeometry(outline, {
      depth: 0.32,
      bevelEnabled: false,
      // Arcs resolve to twice the curve segments, so the hole shares the terrain’s rim vertices.
      curveSegments: rimSegments / 2,
    })
    this.floor = floorSlab.rotateX(-Math.PI / 2).translate(0, -0.32, 0)
    const surface = craterSurface()
    const positions: Array<number> = []
    const normals: Array<number> = []
    const uv: Array<number> = []
    const normal = new Vector3
    const step = 0.05
    for (let i = 0; i < surface.positions.length; i += 3) {
      const x = surface.positions[i]
      const y = surface.positions[i + 1]
      const z = surface.positions[i + 2]
      positions.push(x, y, z)
      uv.push(x / 2, z / 2)
      // Normals of the height field itself keep the relief’s shading on the sparse triangles.
      const dx = craterTerrain.height(x + step, z) - craterTerrain.height(x - step, z)
      const dz = craterTerrain.height(x, z + step) - craterTerrain.height(x, z - step)
      normal.set(-dx, step * 2, -dz).normalize()
      normals.push(normal.x, normal.y, normal.z)
    }
    this.terrain = new Geometry
    this.terrain.setAttribute('position', new Float32BufferAttribute(positions, 3))
    this.terrain.setAttribute('normal', new Float32BufferAttribute(normals, 3))
    this.terrain.setAttribute('uv', new Float32BufferAttribute(uv, 2))
    this.terrain.setIndex(surface.indices)
    this.terrain.computeBoundingBox()
    this.terrain.computeBoundingSphere()
    this.rocks = mergeParts(ejectaBlocks.map(({position, scale, size, turn: [turnY, turnZ]}) => {
      const block = new IcosahedronGeometry(size, 0)
      return block.scale(...scale).rotateY(turnY).rotateZ(turnZ).translate(...position)
    }))
  }

  dispose() {
    this.floor.dispose()
    this.terrain.dispose()
    this.rocks.dispose()
  }
}
