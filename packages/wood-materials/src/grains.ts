import type {WoodGrain} from './woodGraph.ts'
import type {Object3D} from 'three/webgpu'

import {materialProperty} from 'material-graph-kit'
import {attribute, hash, mix, normalGeometry, positionGeometry, select, uniform, varying, vec3} from 'three/tsl'

/**
 * The grain baked into the geometry’s vec3 attribute `name`, piece by piece, as `withWoodGrain` does: meters along the fibers, meters across them and a seed of the piece, so stiles, rails, boards and legs each show their own grain direction and no two pieces share the same figure.
 */
export function attributeGrain(name = 'woodGrain'): WoodGrain {
  const grain = attribute<'vec3'>(name, 'vec3')
  // Every corner of a piece holds the same seed, but interpolating it can still land a hair off, like 4.9999995 for 5, which the floor would turn into another piece wherever the GPU rounds that way, a different patchwork with every jittered frame. Flat, the fragment gets a corner’s seed exactly.
  const seed = varying(grain.z, `${name}Seed`).setInterpolation('flat', 'either')
  return {
    along: grain.x,
    across: grain.y,
    piece: hash(seed.mul(977).floor().abs().add(104_729)),
  }
}

/**
 * The grain of solid wood whose fibers run along an axis of the mesh, the one in the `wood.axis` uniform (see `WoodUniforms.setAxis`): x, y or z, or whichever of x and z lies in the face, as one material does for pieces built along either.
 *
 * The growth rings lie round a pith running along the fibers some way off the mesh’s origin, as round a log, so they arc through it and run on round its edges, broad cathedrals where a face lies along them. Every mesh is a piece of its own, by where its origin lay when it was first drawn, with a pith of its own, which it keeps wherever it moves later, like a bench pushed across the floor.
 */
export function axisGrain(): WoodGrain {
  // Filled for every mesh as it is drawn, from a key it took on its first draw: one program, one value per mesh in the uniforms every mesh has of its own anyway.
  const meshKey = uniform(0).onObjectUpdate(({object}) => (object ? pieceKey(object) : 0))
  const axis = materialProperty('wood.axis', 'vec4')
  const p = positionGeometry
  const n = normalGeometry
  const level = select(n.x.abs().greaterThan(n.z.abs()), vec3(0, 0, 1), vec3(1, 0, 0))
  const fiber = axis.xyz.add(level.mul(axis.w)).normalize().toVar('woodFiber')
  const piece = hash(meshKey).toVar('woodMeshPiece')
  const along = p.dot(fiber).toVar('woodAxisAlong')
  // The pith lies 0.1 to 0.25 m off the mesh’s origin, round the fibers in a direction of the piece’s own.
  const side = select(fiber.y.abs().greaterThan(0.9), vec3(1, 0, 0), vec3(0, 1, 0))
  const u = fiber.cross(side).normalize()
  const v = fiber.cross(u)
  // Marks lie over the face itself: beside the fibers on the piece’s flanks and across both other axes on its ends, blended by a mask of 0 and 1, as a flank’s direction vanishes there.
  const end = fiber.dot(n).abs().step(0.9)
  const beside = mix(n.cross(fiber), v, end).normalize()
  const turn = piece.mul(Math.PI * 2)
  const pith = u.mul(turn.cos()).add(v.mul(turn.sin())).mul(hash(piece.mul(7919).floor().add(31)).mul(0.15).add(0.1))
  const out = p.sub(fiber.mul(along)).sub(pith).toVar('woodAxisOut')
  const growth = out.length().max(1e-4).toVar('woodAxisGrowth')
  // Aslant over both other axes, so the fibers keep their width on every flank and run on round a turned leg, whose sides face every way.
  const across = p.dot(u).mul(1.12).add(p.dot(v).mul(0.84)).toVar('woodAxisAcross')
  return {
    along,
    across,
    cut: {
      growth,
      quarter: out.dot(beside).div(growth),
    },
    end,
    face: {
      across: p.dot(beside),
      along: mix(along, p.dot(u), end),
    },
    piece,
  }
}

/** The key of a mesh’s own piece of wood, taken from where its origin lies the first time it is asked for and kept from then on. */
function pieceKey(object: Object3D) {
  const data = object.userData as {woodPieceKey?: number}
  if (data.woodPieceKey === undefined) {
    const [x, y, z] = object.matrixWorld.elements.slice(12, 15)
    data.woodPieceKey = Math.floor(Math.abs(x * 7.31 + y * 3.17 + z * 5.93) * 97) + 10_007
  }
  return data.woodPieceKey
}
