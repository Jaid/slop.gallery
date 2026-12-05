import type {PickupShape} from '#src/lib/gallery/pickups/Pickup.ts'
import type {Vec3} from '../../types.ts'
import type {LatticePoint} from '../lattice.ts'

import hsl from 'okhsl'
import {BufferGeometry, Float32BufferAttribute} from 'three/webgpu'

import {PickupModel} from '#src/lib/gallery/pickups/Pickup.ts'
import GrainedWoodMaterial from '#src/lib/materials/GrainedWoodMaterial.ts'
import {createMetal, metalFinishes} from '#src/lib/materials/metals.ts'

import {samplesWithin} from '../../../geometry.ts'
import {steelMask} from '../../armor/plating.ts'
import lodge from '../../lodge.ts'
import {lodgeHatchetHook} from '../../lodgeInterior/layout.ts'
import {withWoodGrain} from '../../woodGrain.ts'
import Curio from '../base/Curio.ts'
import latticeGeometry from '../lattice.ts'

/** how far the straight pieces its meshes are cut into may stand off the head’s curves and the haft’s, in meters: under a third of a pixel from as close as the camera gets to it */
const tolerance = 0.0001
const handleAround = 24
const handleLength = 0.5
/** where the bevel ground from the head’s edge meets its cheek, as a share of the way from the edge back to the poll */
const shoulder = 0.3
/** how wide the strip across the shoulder is that rounds it off, as such a share: one piece of the head’s lattice spans it, and the shading turns from the bevel’s to the cheek’s between the columns as far beyond its sides */
const shoulderEase = 1 / 29
/** the stretch of the haft within the head’s eye, in meters up the haft: nothing sees it between the cheeks, so the haft spends no row on it */
const eye = [0.34, 0.465] as const
/**
 * The head’s cheek toward +z at a place along its edge, from its lower end at 0 to its upper one at 1, and behind the edge, from the edge at 0 back to the poll at 1: where it lies, how far it stands off the head’s middle plane and how polished it is.
 */
function cheek(along: number, behindEdge: number) {
  const bottom = 0.282 + 0.068 * behindEdge ** 0.8
  const top = 0.528 - 0.075 * behindEdge ** 0.8
  const edgeX = -0.154 - 0.03 * (1 - (2 * along - 1) ** 2)
  const bevel = Math.min(1, behindEdge / shoulder) ** 1.15
  return {
    x: edgeX * (1 - behindEdge) + 0.08 * behindEdge,
    y: bottom + (top - bottom) * along,
    half: 0.00045 + 0.023 * bevel * (1 - 0.09 * Math.abs(2 * along - 1)),
    polish: Math.max(0.12, 1 - behindEdge / 0.35),
  }
}
/** A way across the cheek as a curve in space, by the place on the cheek at every place along the way. */
const cheekCurve = (place: (at: number) => ReturnType<typeof cheek>) => (at: number) => {
  const {x, y, half} = place(at)
  return [x, y, half] as const
}
/**
 * The curved cutting edge flares above and below the narrow eye of the head.
 * Its cheeks are a lattice whose rows and columns lie only as close as its curves need: close along the edge and where its outline turns in toward its ends, and far apart across the flat of the cheeks.
 */
function headGeometry() {
  // A row every way the edge and the ridge along the cheeks’ middle take, a column every way the outline and the bevel take.
  const alongs = samplesWithin([0, shoulder, 1].map(behindEdge => cheekCurve(along => cheek(along, behindEdge))), tolerance, {breaks: [0.5]})
  const across = [0, 0.5, 1].map(along => cheekCurve(behindEdge => cheek(along, behindEdge)))
  // Up to the shoulder’s strip and on from it, a column on either side of it and one as far beyond each.
  const behinds = [...samplesWithin(across, tolerance, {
    to: shoulder - shoulderEase / 2,
    breaks: [shoulder - shoulderEase * 1.5],
  }), ...samplesWithin(across, tolerance, {
    from: shoulder + shoulderEase / 2,
    breaks: [shoulder + shoulderEase * 1.5],
  })]
  const [headRows, headColumns] = [alongs.length, behinds.length]
  const outline = alongs.map(along => behinds.map(behindEdge => cheek(along, behindEdge)))
  const positions: Array<number> = []
  const masks: Array<number> = []
  const indices: Array<number> = []
  const vertex = (x: number, y: number, z: number, polish: number) => {
    positions.push(x, y, z)
    masks.push(0, polish)
    return positions.length / 3 - 1
  }
  // Two smoothly curved cheeks, sharpened to the same thin edge.
  for (const side of [1, -1]) {
    const base = positions.length / 3
    for (const row of outline) {
      for (const {x, y, half, polish} of row) {
        vertex(x, y, side * half, polish)
      }
    }
    for (let row = 0; row < headRows - 1; row++) {
      for (let column = 0; column < headColumns - 1; column++) {
        const a = base + row * headColumns + column
        const [b, c, d] = [a + 1, a + headColumns, a + headColumns + 1]
        indices.push(...side > 0 ? [a, b, c, b, d, c] : [a, c, b, b, c, d])
      }
    }
  }
  // Close the curved edge, poll, top and bottom of the forged head.
  const rim = [
    ...outline[0],
    ...outline.slice(1).map(row => row.at(-1)!),
    ...outline.at(-1)!.toReversed().slice(1),
    ...outline.toReversed().slice(1).map(row => row[0]),
  ]
  for (let index = 0; index < rim.length - 1; index++) {
    const [from, to] = [rim[index], rim[index + 1]]
    const a = vertex(from.x, from.y, from.half, from.polish)
    const b = vertex(from.x, from.y, -from.half, from.polish)
    const c = vertex(to.x, to.y, to.half, to.polish)
    const d = vertex(to.x, to.y, -to.half, to.polish)
    indices.push(a, b, c, c, b, d)
  }
  const geometry = new BufferGeometry
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute(steelMask.name, new Float32BufferAttribute(masks, steelMask.size))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}
/**
 * An ash haft, slightly bowed and slimmer in the grip, with a broad flared butt.
 * Its rows lie only as close as its swell and its bow need, closest round the butt, and one band spans the stretch within the head’s {@link eye}.
 */
function haftGeometry() {
  const section = (y: number) => {
    const grip = Math.exp(-(((y - 0.23) / 0.12) ** 2))
    const butt = Math.exp(-(((y - 0.052) / 0.046) ** 2))
    return {
      halfWidth: 0.019 - 0.0038 * grip + 0.008 * butt,
      halfDepth: 0.014 - 0.002 * grip + 0.0035 * butt,
      bend: 0.008 * Math.sin(Math.PI * y / handleLength),
    }
  }
  // either flank of it, by the height
  const flanks = [-1, 1].map(side => (y: number) => {
    const {bend, halfDepth, halfWidth} = section(y)
    return [bend + side * halfWidth, y, halfDepth] as const
  })
  // From its top down to the eye, and from the eye down to its butt.
  const heights = [[handleLength, eye[1]], [eye[0], handleLength - 0.49]].flatMap(([from, to]) => samplesWithin(flanks, tolerance, {
    from,
    to,
  }))
  const rows = heights.map(y => {
    const {bend, halfDepth, halfWidth} = section(y)
    return Array.from({length: handleAround}, (_ignoredColumn, column): LatticePoint => {
      const angle = Math.PI * 2 * column / handleAround
      return {
        position: [bend + halfWidth * Math.sin(angle), y, halfDepth * Math.cos(angle)],
      }
    })
  })
  return withWoodGrain(latticeGeometry(rows, {
    start: {position: [0, handleLength + 0.001, 0]},
    end: {position: [0, 0.004, 0]},
  }), (x, y, z) => [y, x + z * 0.35], 0.43)
}
/**
 * A short camp hatchet with a flared, honed forged-steel head and a curved ash haft.
 * It hangs by a leather loop from a hook on the Lodge’s fireplace pillar, and steers a Transparent Orb in the Forge to a Horror Orb.
 * In its own frame the haft rises along +y, and the blade points toward -x.
 */
export default class Hatchet extends Curio {
  readonly id = 'hatchet'
  readonly mass = 1.25
  // Suspended in front of the right-hand pillar, with the head pointing down.
  readonly position: Vec3 = [
    lodge.center[0] + lodgeHatchetHook.position[0] + lodgeHatchetHook.hatchetOffset[0],
    lodge.floorY + lodgeHatchetHook.position[1] + lodgeHatchetHook.hatchetOffset[1],
    lodge.center[1] + lodgeHatchetHook.position[2] + lodgeHatchetHook.hatchetOffset[2],
  ]
  readonly reach = 0.37
  readonly room = 'lodge'
  // Turn the head downward while leaving the blade facing the outside of the hearth.
  override readonly rotation: Vec3 = [Math.PI, 0, 0]
  // the haft, the head’s thick cheeks round the eye and its thin blade flaring out toward the edge, the steel ten times as heavy as the ash
  readonly shapes: ReadonlyArray<PickupShape> = [{
    kind: 'capsule',
    length: 0.47,
    position: [0.004, 0.255, 0],
    radius: 0.016,
  }, {
    border: 0.005,
    density: 10,
    kind: 'box',
    position: [-0.01, 0.4, 0],
    size: [0.18, 0.16, 0.046],
  }, {
    border: 0.005,
    density: 10,
    kind: 'box',
    position: [-0.137, 0.405, 0],
    size: [0.094, 0.24, 0.024],
  }]
  readonly title = 'A well-used hatchet, sharp as a warning'
  override readonly type = 'fixed'

  createModel() {
    return new PickupModel([
      {
        name: 'hatchet-steel',
        geometry: headGeometry(),
        material: createMetal(metalFinishes.forgedSteel, {mask: steelMask.name}),
      },
      {
        name: 'hatchet-haft',
        geometry: haftGeometry(),
        material: new GrainedWoodMaterial({
          heartwood: [hsl.integer(60, 50, 34), hsl.integer(67, 50, 55)],
          latewood: hsl.integer(57, 45, 21),
        }, {roughness: 0.57}),
      },
    ])
  }
}
