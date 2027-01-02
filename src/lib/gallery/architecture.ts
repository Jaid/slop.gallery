import type {Wall, WallOpening} from '../placement/wallGeometry.ts'
import type {EndCuts} from './endCuts.ts'
import type {Arrayable} from 'type-fest'

import {ADDITION, Brush, Evaluator, SUBTRACTION} from 'three-bvh-csg'
import {mergeVertices, toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js'
import {BoxGeometry, BufferGeometry, ExtrudeGeometry, MeshBasicNodeMaterial, Shape, Vector2, Vector3} from 'three/webgpu'

import {openingArc, openingCircle} from '../placement/wallGeometry.ts'
import {baseboardBandFront, baseboardCapFront, baseboardCapHeight, corniceBands, defaultBaseboardHeight, openingCasingFronts, openingPlinth, wallEndBoard, wallFace, wallOpeningTrim} from './architectureDimensions.ts'
import {bendGeometry, curveSegments as bendSegments, sliceAlongX, wallCurveSegments} from './CurvedBoxGeometry.ts'
import {baseboardCuts as cutBaseboard, cutTo, endPlanes, plasterCuts, trimCuts, wallRun} from './endCuts.ts'
import profiledBaseboardGeometry from './profiledBaseboardGeometry.ts'
import rakeGeometry from './rakeGeometry.ts'

export {wallFace, wallOpeningTrim, wallTop} from './architectureDimensions.ts'

/** how far, in meters, the straight pieces an opening’s arch is cut into may stand off it: a third of a pixel from a meter away, and finer than a wall’s {@link Wall.curveTolerance}, as an opening’s edge is seen up close */
const openingTolerance = 0.001
/**
 * How many segments a shape cuts the arc of the opening into, `padding` meters further out round it, which it then doubles: as few as keep its pieces within {@link openingTolerance} of the arc, 21 for a half round 2.8 m wide. A rectangle has no arc to cut.
 */
export const openingSegments = (hole: WallOpening, padding = 0) => {
  if (hole.profile === 'rectangle') {
    return 1
  }
  const {radius, span} = hole.profile === 'round' ? {
    radius: openingCircle(hole).radius + padding,
    span: Math.PI * 2,
  } : (() => {
    const {radius: arc} = openingArc(hole)
    const half = hole.width / 2 + padding
    return {
      radius: arc + padding,
      span: Math.PI - 2 * Math.atan2(Math.sqrt(Math.max(0, (arc + padding) ** 2 - half ** 2)), half),
    }
  })()
  return Math.max(4, Math.ceil(span / Math.sqrt(8 * openingTolerance / radius) / 2))
}
/** a molded baseboard’s faces bend smoothly round its curves, but break at sharper turns than this, like those at its fillets */
const baseboardCrease = Math.PI / 6
/** how far a straight edge of a curved wall’s face may stand off its curve without a tolerance of its own, in meters: an edge of length l on radius r stands l² / 8r off */
const bendTolerance = 0.0005
/** How far apart a curved wall’s parts are sliced before bending, so their long faces curve with it: as far apart as its own facets with a tolerance of its own, so the slices fall on their edges, and otherwise within {@link bendTolerance}. */
const bendStep = (wall: Wall) => {
  const step = wall.width / wallCurveSegments(wall)
  return wall.curveTolerance === undefined ? Math.min(step, Math.sqrt(8 * Math.abs(wall.curveRadius!) * bendTolerance)) : step
}
/** how long the first and the last facet of a wall cut to a {@link Wall.curveTolerance} are, in meters */
const endFacet = 0.02
/**
 * Where a curved wall cut to a {@link Wall.curveTolerance} is sliced besides its steps: {@link endFacet} in from both of its ends.
 * A facet’s chord meets the next wall at its end at half its turn; cut that coarsely, the kink left an inside corner of a few degrees, whose edge between the two walls’ colliders knocked an orb rolling along the baseboard off it. So short, its facet meets the next wall all but in line, and the kink moves inside the wall’s own collider, which smooths it over.
 */
const endSlices = (wall: Wall) => (wall.curveRadius && wall.curveTolerance !== undefined && wall.width > endFacet * 4 ? [-wall.width / 2 + endFacet, wall.width / 2 - endFacet] : [])
/** The opening’s outline in the wall’s plane, `padding` meters further out around its sides and top, like its casing, from `bottom` up, or for a round opening, all round its circle. */
export const openingShape = (hole: WallOpening, padding = 0, bottom = hole.bottom ?? -0.5) => {
  const shape = new Shape
  // A round opening is a circle all round, its casing as wide.
  if (hole.profile === 'round') {
    const {radius, center} = openingCircle(hole)
    shape.absarc(hole.u, center, radius + padding, 0, Math.PI * 2, false)
    return shape
  }
  const halfWidth = hole.width / 2 + padding
  shape.moveTo(hole.u - halfWidth, bottom)
  shape.lineTo(hole.u + halfWidth, bottom)
  if (hole.profile === 'arch') {
    // A padded segmental arch keeps its center, so its casing stays as wide all round.
    const {radius, center} = openingArc(hole)
    const angle = Math.atan2(Math.sqrt(Math.max(0, (radius + padding) ** 2 - halfWidth ** 2)), halfWidth)
    const spring = center + Math.sin(angle) * (radius + padding)
    shape.lineTo(hole.u + halfWidth, spring)
    shape.absarc(hole.u, center, radius + padding, angle, Math.PI - angle, false)
  } else {
    shape.lineTo(hole.u + halfWidth, hole.height + padding)
    shape.lineTo(hole.u - halfWidth, hole.height + padding)
  }
  shape.closePath()
  return shape
}
const extrude = (shape: Arrayable<Shape>, depth: number, z: number, segments: number) => {
  const extrudedProfile = new ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    steps: 1,
    curveSegments: segments,
  })
  return extrudedProfile.translate(0, 0, z)
}

export type ArchitectureGeometry = ReturnType<typeof createArchitectureGeometry>
type ArchitectureParts = ReturnType<typeof cutArchitecture>
export function colliderGeometry(geometry: BufferGeometry): [Float32Array, Uint32Array] {
  // UV seams and lathe poles are render attributes, not physical cracks. Weld only positions and remove zero-area faces before Rapier builds its contact topology.
  const surface = new BufferGeometry
  surface.setAttribute('position', geometry.getAttribute('position'))
  surface.setIndex(geometry.index)
  const welded = mergeVertices(surface, 1e-6)
  try {
    const positions = welded.getAttribute('position')
    const vertices = Float32Array.from(positions.array)
    const indices: Array<number> = []
    const source = welded.index!
    const origin = new Vector3
    const ab = new Vector3
    const ac = new Vector3
    for (let i = 0; i < source.count; i += 3) {
      const a = source.getX(i)
      const b = source.getX(i + 1)
      const c = source.getX(i + 2)
      origin.fromBufferAttribute(positions, a)
      ab.fromBufferAttribute(positions, b).sub(origin)
      ac.fromBufferAttribute(positions, c).sub(origin)
      if (ab.cross(ac).lengthSq() > 1e-20) {
        indices.push(a, b, c)
      }
    }
    return [vertices, Uint32Array.from(indices)]
  } finally {
    welded.dispose()
    surface.dispose()
  }
}
/**
 * The trim without its triangles in the planes of the wall’s ends, as its `cuts` leave them, for its collider, where the next wall’s trim takes its place.
 * Where two walls meet end to end, like a curved wall round a turn and the straight one after it, a baseboard swept along a sloping floor ends in a cap buried in the next wall’s baseboard, but the colliders’ edge repair only welds the triangles of one collider: an orb rolling along the baseboards caught on the cap’s edge, where the floor’s contact bends at the seam, and was knocked off them. Caps mitered together round an outside corner slowed orbs down just the same, most of all along the chords of a bend.
 * An end square in line with the next wall’s face stands free and keeps its cap.
 */
function withoutEnds(part: BufferGeometry, wall: Wall, cuts: EndCuts) {
  const position = part.getAttribute('position')
  const index = part.index
  const count = index ? index.count : position.count
  const kept: Array<number> = []
  const corner = new Vector3
  const ends = endPlanes(wall, cuts).filter((_, end) => {
    const cut = cuts[end]
    return cut && cut.slant < 0 || wall.baseboardProfile && (!cut || cut.slant)
  })
  if (!ends.length) {
    return part
  }
  for (let i = 0; i < count; i += 3) {
    const corners = [0, 1, 2].map(k => (index ? index.getX(i + k) : i + k))
    const inEnd = ends.some(({point, normal}) => corners.every(c => Math.abs(corner.fromBufferAttribute(position, c).sub(point).dot(normal)) < 1e-5))
    if (!inEnd) {
      kept.push(...corners)
    }
  }
  const result = new BufferGeometry
  result.setAttribute('position', position)
  result.setIndex(kept)
  return result
}
/**
 * Leaves the part’s back out of what it draws: the triangles lying on the wall’s face, which the plaster covers, in the wall’s frame before it bends. They move to the end of its index, past its draw range, and stay in its buffers, as its collider and whatever else reads them take the whole solid.
 * `across` are the openings the part runs across uncut, like a cornice over a cased doorway: what of its back lies over one of them shows from behind and stays. A raking wall’s part is sheared by its `slope` by now, its openings with it.
 */
function hideBack(part: BufferGeometry, across: ReadonlyArray<WallOpening> = [], slope = 0) {
  const position = part.getAttribute('position')
  const corners = part.index ? [...part.index.array] : Array.from({length: position.count}, (_, corner) => corner)
  const gaps = across.map(hole => {
    const outline = openingShape(hole, 0, hole.bottom ?? 0).getPoints()
    return {
      top: Math.max(...outline.map(point => point.y)),
      bottom: Math.min(...outline.map(point => point.y)),
      left: Math.min(...outline.map(point => point.x)),
      right: Math.max(...outline.map(point => point.x)),
    }
  })
  const shown: Array<number> = []
  const hidden: Array<number> = []
  for (let corner = 0; corner < corners.length; corner += 3) {
    const triangle = corners.slice(corner, corner + 3)
    const xs = triangle.map(vertex => position.getX(vertex))
    const ys = triangle.map(vertex => position.getY(vertex) - slope * position.getX(vertex))
    const covered = triangle.every(vertex => Math.abs(position.getZ(vertex) - wallFace) < 1e-6) && !gaps.some(gap => Math.max(...xs) > gap.left && Math.min(...xs) < gap.right && Math.max(...ys) > gap.bottom && Math.min(...ys) < gap.top)
    ;(covered ? hidden : shown).push(...triangle)
  }
  if (hidden.length) {
    part.setIndex([...shown, ...hidden])
    part.setDrawRange(0, shown.length)
  }
}
// CSG runs once per wall layout, never in the animation loop.
function cutArchitecture(wall: Wall) {
  const top = wall.height + 0.3
  const baseboardHeight = wall.baseboardHeight ?? defaultBaseboardHeight
  const capHeight = wall.baseboardCapHeight ?? baseboardCapHeight
  if (!Number.isFinite(capHeight) || capHeight <= 0 || !Number.isFinite(baseboardHeight) || baseboardHeight <= capHeight) {
    throw new RangeError('A baseboard needs a finite height greater than its positive cap height.')
  }
  if (wall.curveRadius && wall.slope) {
    throw new RangeError('Curved walls cannot rake; their baseboards can follow a sloping floor instead.')
  }
  const boarded = [-1, 1].filter((_, index) => wall.endBoards?.[index])
  if (boarded.length && (wall.curveRadius || wall.trimStyle === 'none' || wall.baseboardProfile || wall.baseboardSection)) {
    throw new RangeError('Only a straight wall with the plain bands of a baseboard takes boards over its ends.')
  }
  const baseboardSection = wall.baseboardSection
  if (baseboardSection) {
    const [first] = baseboardSection
    const last = baseboardSection.at(-1)
    const descends = (y: number, index: number) => index > 0 && y < baseboardSection[index - 1][1]
    if (wall.baseboardProfile || wall.slope || baseboardSection.length < 2 || first[1] !== 0 || last?.[0] !== wallFace || !(last[1] > 0) || baseboardSection.some(([front, y], index) => !Number.isFinite(front + y) || front < wallFace || descends(y, index))) {
      throw new RangeError('A baseboard’s section runs along a level floor, from its toe on the floor up to the wall’s face, never inside the wall or downward.')
    }
  }
  const box = (width: number, height: number, depth: number, x: number, y: number, z: number) => {
    const bendableBlock = new BoxGeometry(width, height, depth, wall.curveRadius ? bendSegments(width, wall.curveRadius, wall.curveTolerance) : 1)
    return bendableBlock.translate(x, y, z)
  }
  const baseboardCuts = cutBaseboard(wall)
  const corniceCuts = trimCuts(wall)
  // A part running the full width ends on the bisector of a corner, through the corner of both wall faces, meeting the adjoining wall’s.
  const cutEnds = (geometry: BufferGeometry, cuts: EndCuts) => {
    if (!cuts.some(Boolean)) {
      return geometry
    }
    const position = geometry.getAttribute('position')
    for (let vertex = 0; vertex < position.count; vertex++) {
      position.setX(vertex, cutTo(wall, cuts, position.getX(vertex), position.getZ(vertex)))
    }
    geometry.computeVertexNormals()
    return geometry
  }
  /** A box cut like {@link cutEnds}, its texture running on past its ends at the same scale instead of stretching with it. */
  const cutBox = (cuts: EndCuts, ...[width, ...rest]: Parameters<typeof box>) => {
    const block = box(width, ...rest)
    const before = block.getAttribute('position').clone()
    cutEnds(block, cuts)
    const position = block.getAttribute('position')
    const uv = block.getAttribute('uv')
    // BoxGeometry lists the faces of its two ends first, whose texture runs across the wall, and its back last, whose texture runs the other way.
    const [ends, back] = [8, position.count - (block.parameters.widthSegments + 1) * 2]
    for (let vertex = ends; vertex < position.count; vertex++) {
      const shift = (position.getX(vertex) - before.getX(vertex)) / width
      uv.setX(vertex, uv.getX(vertex) + (vertex < back ? shift : -shift))
    }
    return block
  }
  const evaluator = new Evaluator
  evaluator.useGroups = false
  const material = new MeshBasicNodeMaterial
  const brushes: Array<Brush> = []
  const retained = new Set<BufferGeometry>
  const brush = (geometry: BufferGeometry) => {
    const result = new Brush(geometry, material)
    result.updateMatrixWorld(true)
    brushes.push(result)
    return result
  }
  const holes = wall.holes ?? []
  const cutters = holes.map(hole => brush(extrude(openingShape(hole), 2, -0.5, openingSegments(hole))))
  const cut = (geometry: Brush | BufferGeometry, through = cutters) => {
    let result = geometry instanceof Brush ? geometry : brush(geometry)
    for (const cutter of through) {
      const target = brush(new BufferGeometry)
      result = evaluator.evaluate(result, cutter, SUBTRACTION, target)
    }
    result.geometry.computeBoundingBox()
    result.geometry.computeBoundingSphere()
    retained.add(result.geometry)
    return result.geometry
  }
  try {
    // Paired room faces meet at z = 0 instead of occupying overlapping solids. No eye sees a wall’s back there, but it stays: it faces away from the light of the room behind, so that light’s shadow map draws it, a wall’s depth before this wall’s face comes. The face alone lets the light through along the corners where it meets the next wall.
    const surface = cut(cutBox(plasterCuts(wall), wall.width, top, wallFace, 0, top / 2, wallFace / 2))
    // Trim starts at the plaster face so their exposed doorway reveals never overlap.
    const trimBox = (width: number, height: number, front: number, x: number, y: number) => brush(box(width, height, front - wallFace, x, y, (front + wallFace) / 2))
    // The baseboard runs on to the front of a board over the wall’s end.
    const bandWidth = wall.width + boarded.length * wallEndBoard.thickness
    const bandMiddle = boarded.reduce((sum, side) => sum + side * wallEndBoard.thickness / 2, 0)
    const baseboardBand = (bottom: number, height: number, front: number) => brush(cutBox(baseboardCuts, bandWidth, height, front - wallFace, bandMiddle, bottom + height / 2, (front + wallFace) / 2))
    /** The board over the wall’s end on the side, from its center line round the corner onto its face. A raking wall’s is as much longer as its outer edge drops. */
    const endBoard = (side: number) => {
      const {lap, thickness} = wallEndBoard
      const front = wallFace + thickness
      const section = [[0, 0], [thickness, 0], [thickness, front], [-lap, front], [-lap, wallFace], [0, wallFace]]
      // Its section is drawn lying on the floor and extruded upright.
      const board = new ExtrudeGeometry(new Shape(section.map(([x, z]) => new Vector2(side * (wall.width / 2 + x), -z))), {
        depth: top + Math.abs(wall.slope ?? 0) * thickness,
        bevelEnabled: false,
      })
      return brush(board.rotateX(-Math.PI / 2))
    }
    /**
     * Both bands swept along the actual floor contact in one stepped section, instead of burying a horizontal molding in the ramp and exposing a tapering triangular stub. A curved wall’s are cut where it is sliced for bending as well, so the slices find nothing more to cut.
     */
    const profiledBaseboard = (profile: NonNullable<Wall['baseboardProfile']>) => brush(profiledBaseboardGeometry(profile, [
      {
        top: baseboardHeight - capHeight,
        front: baseboardBandFront,
      },
      {
        top: baseboardHeight,
        front: baseboardCapFront,
      },
    ], wallFace, wall.curveRadius ? {
      origin: -wall.width / 2,
      step: bendStep(wall),
      extra: endSlices(wall),
    } : undefined, baseboardCuts.some(Boolean) ? (x, depth) => cutTo(wall, baseboardCuts, x, depth) : undefined))
    /** The baseboard swept along the wall through its {@link Wall.baseboardSection}, between its wall face and the toe and top that meet it. */
    const sectionBand = (points: NonNullable<Wall['baseboardSection']>) => {
      const shape = new Shape
      shape.moveTo(wallFace, 0)
      for (const [front, y] of points) {
        shape.lineTo(front, y)
      }
      shape.closePath()
      // Swept along z, then turned so that it runs along x, the section’s x standing out of the wall.
      const swept = new ExtrudeGeometry(shape, {
        depth: wall.width,
        bevelEnabled: false,
        steps: wallCurveSegments(wall),
        curveSegments: 1,
      })
      swept.rotateY(-Math.PI / 2).translate(wall.width / 2, 0, 0)
      cutEnds(swept, baseboardCuts)
      // Smoothed in centimeters, as the normal utility welds positions closer than 0.01 units, which would merge the section’s small steps.
      const smooth = toCreasedNormals(swept.scale(100, 100, 100), baseboardCrease).scale(0.01, 0.01, 0.01)
      swept.dispose()
      return brush(smooth)
    }
    const trim: Array<BufferGeometry> = []
    if (wall.trimStyle !== 'none') {
      let molding = baseboardSection ? sectionBand(baseboardSection) : (wall.baseboardProfile ? profiledBaseboard(wall.baseboardProfile) : baseboardBand(0, baseboardHeight - capHeight, baseboardBandFront))
      const join = (part: Brush) => {
        molding = evaluator.evaluate(molding, part, ADDITION, brush(new BufferGeometry))
      }
      if (!baseboardSection && !wall.baseboardProfile) {
        join(baseboardBand(baseboardHeight - capHeight, capHeight, baseboardCapFront))
      }
      for (const side of boarded) {
        join(endBoard(side))
      }
      for (const hole of holes) {
        if (hole.casing === false) {
          continue
        }
        const front = openingCasingFronts[wall.trimStyle === 'plain' ? 'plain' : 'classic']
        join(brush(extrude(openingShape(hole, wallOpeningTrim, hole.bottom ? hole.bottom - wallOpeningTrim : 0), front - wallFace, wallFace, openingSegments(hole, wallOpeningTrim))))
        if (wall.trimStyle === 'plain' || hole.bottom) {
          continue
        }
        for (const side of [-1, 1]) {
          join(trimBox(openingPlinth.width, openingPlinth.height, openingPlinth.front, hole.u + side * (hole.width / 2 + wallOpeningTrim / 2), openingPlinth.height / 2))
        }
      }
      // Cut the assembled solid once, leaving a single reveal instead of coplanar faces from the baseboard, arch and plinth. Rendering and collision share this geometry.
      const molded = cut(molding)
      // Where the baseboards next to an opening run over both of its sides, nothing is left to draw.
      if (molded.getAttribute('position').count) {
        trim.push(molded)
      } else {
        retained.delete(molded)
      }
    }
    const glazing = (wall.holes ?? []).filter(hole => hole.glassThickness).map(hole => {
      const bottom = hole.bottom ?? 0
      const geometry = extrude(openingShape(hole, 0, bottom), hole.glassThickness!, (wallFace - hole.glassThickness!) / 2, openingSegments(hole))
      geometry.computeBoundingBox()
      geometry.computeBoundingSphere()
      retained.add(geometry)
      return geometry
    })
    // Raking bands are sheared with the wall rather than rotated: their ends stay plumb and flush with
    // the wall ends, and their vertical section matches the level cornice they meet at a stair landing. Round an outside corner they turn level.
    // Like the baseboards, both bands start at the plaster face, so their ends never share the wall’s end faces. The lower band
    // stands 1 cm proud of a classic opening casing (0.27 m), which can run up into it in low rooms.
    const corniceBand = (height: number, front: number, y: number) => cutBox(corniceCuts, wall.width, height, front - wallFace, 0, y, (front + wallFace) / 2)
    // Bare openings cut through it, so it doesn’t run across them like a lintel.
    const bare = cutters.filter((_, index) => holes[index].casing === false)
    const cornice = wall.trimStyle === 'none' || wall.cornice === false ? [] : corniceBands.map(({height, front, drop}) => {
      const band = corniceBand(height, front, wall.height - drop)
      return bare.length ? cut(band, bare) : band
    })
    for (const part of cornice) {
      retained.add(part)
    }
    const run = wallRun(wall)
    if (wall.slope) {
      for (const geometry of [surface, ...trim, ...glazing, ...cornice]) {
        rakeGeometry(geometry, wall.slope, run)
        geometry.computeBoundingBox()
        geometry.computeBoundingSphere()
      }
    }
    for (const part of retained) {
      // Cutting the openings and sweeping the baseboards along the floor leave long faces; cut again, they curve with the wall instead of running straight across, and the cut’s T-junctions stay a fraction of a millimeter apart.
      // What runs on past an end is cut there as well, as it goes straight on.
      const slices = [...endSlices(wall), ...run.filter(Number.isFinite)]
      if (wall.curveRadius && (wall.holes?.length || wall.baseboardProfile || slices.length)) {
        sliceAlongX(part, bendStep(wall), -wall.width / 2, slices)
      }
      // Trim and cornice start at the plaster face, which hides their backs. Every opening is cut out of the trim, but only the bare ones out of the cornice.
      if (trim.includes(part)) {
        hideBack(part)
      } else if (cornice.includes(part)) {
        hideBack(part, holes.filter(hole => hole.casing !== false), wall.slope)
      }
      if (wall.curveRadius) {
        bendGeometry(part, wall.curveRadius, run)
      }
      part.computeBoundingBox()
      part.computeBoundingSphere()
    }
    const collision = [surface, ...trim.map(part => withoutEnds(part, wall, baseboardCuts)), ...glazing].map(colliderGeometry)
    return {
      surface,
      cornice,
      trim,
      glazing,
      collision,
    }
  } catch (error) {
    for (const geometry of retained) {
      geometry.dispose()
    }
    throw error
  } finally {
    for (const createdBrush of brushes) {
      createdBrush.disposeCacheData()
      if (!retained.has(createdBrush.geometry)) {
        createdBrush.geometry.dispose()
      }
    }
    material.dispose()
  }
}
const withDisposal = (parts: ArchitectureParts) => ({
  ...parts,
  dispose() {
    for (const geometry of [parts.surface, ...parts.cornice, ...parts.trim, ...parts.glazing]) {
      geometry.dispose()
    }
  },
})
export function createArchitectureGeometry(wall: Wall) {
  return withDisposal(cutArchitecture(wall))
}

const architectureKey = (wall: Wall) => JSON.stringify([wall.width, wall.height, wall.holes ?? [], wall.slope ?? 0, wall.baseboardProfile ?? null, wall.trimStyle ?? 'classic', wall.cornice ?? true, wall.curveRadius ?? 0, wall.baseboardHeight ?? defaultBaseboardHeight, wall.baseboardCapHeight ?? baseboardCapHeight, wall.baseboardSection ?? null, wall.miters ?? null, wall.baseboardMiters ?? null, wall.baseboardInsets ?? null, wall.outsideCorners ?? null, wall.curveTolerance ?? null, wall.endBoards ?? null])
const cache = new Map<string, ArchitectureGeometry>
/** The wall’s architecture, cut the first time a wall of its layout asks for it and shared by every wall of that layout. */
export function architectureGeometry(wall: Wall) {
  const key = architectureKey(wall)
  let geometry = cache.get(key)
  if (!geometry) {
    geometry = createArchitectureGeometry(wall)
    cache.set(key, geometry)
  }
  return geometry
}

// Bun’s types claim import.meta.hot always exists, but outside the Vite dev server it is undefined.
if (import.meta.hot as ImportMeta['hot'] | undefined) {
  import.meta.hot.dispose(() => {
    for (const geometry of cache.values()) {
      geometry.dispose()
    }
    cache.clear()
  })
}
