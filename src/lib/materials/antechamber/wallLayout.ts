import type {Wall} from '#src/lib/placement/wallGeometry.ts'
import type {Node} from 'three/webgpu'

import {float, normalGeometry, positionLocal, select, uniform, vec2} from 'three/tsl'
import {Vector4} from 'three/webgpu'

import {corniceBands, defaultBaseboardHeight, openingPlinth, wallFace, wallOpeningTrim} from '#src/lib/gallery/architectureDimensions.ts'

type Float = Node<'float'>

/** Where a point lies on the walls of the Antechamber and on their moldings. Every wall hands in its own measures by the names `WallSurface` gives its meshes, so all of them share one material. */
export default function wallLayout(walls: ReadonlyArray<Wall>) {
  const sizes = new Map<string, Vector4>
  const openings = new Map<string, Vector4>
  for (const wall of walls) {
    if (wall.room !== 'antechamber') {
      continue
    }
    const hole = wall.holes?.[0]
    const underside = wall.height - (wall.cornice === false ? 0 : corniceBands[0].drop + corniceBands[0].height / 2)
    const extent = new Vector4(wall.width / 2 - wallFace, underside, wall.slope ?? 0, (wall.baseboardHeight ?? defaultBaseboardHeight) - defaultBaseboardHeight)
    for (const part of ['wall', 'trim', 'cornice']) {
      const name = `${part}-${wall.id}`
      sizes.set(name, extent)
      openings.set(name, new Vector4(hole ? hole.width / 2 : -10, hole?.height ?? 0, hole?.profile === 'arch' ? 1 : 0, part === 'wall' ? 0 : 1))
    }
  }
  /** half the width, the underside of the cornice, the slope along a flight and how much higher the baseboard is there */
  const bounds = uniform(new Vector4).onObjectUpdate(({object}) => sizes.get(object!.name))
  /** half the opening’s width, its height, whether it is an arch and whether this is a molding */
  const cut = uniform(new Vector4).onObjectUpdate(({object}) => openings.get(object!.name))
  const top = bounds.y
  // Along a flight, heights count from its sloping baseboard. The casing follows an arch, but turns a corner at a square door.
  const {x} = positionLocal
  const y = positionLocal.y.sub(x.mul(bounds.z)).sub(bounds.w).toVar()
  const upward = vec2(bounds.z.negate(), 1)
  const jamb = x.abs().sub(cut.x)
  const lintel = y.sub(cut.y)
  const round = cut.z.greaterThan(0)
  const crown = vec2(x, y.sub(cut.y.sub(cut.x)).max(0))
  const opening = select(round, crown.length().sub(cut.x), jamb.max(lintel)).toVar()
  const outward = select(round, crown.div(crown.length().max(0.001)), select(jamb.greaterThan(lintel), vec2(x.sign(), 0), upward))
  const side = bounds.x.sub(x.abs()).min(opening.sub(wallOpeningTrim))
  const pixel = vec2(x, y).fwidth().max(positionLocal.z.fwidth()).toVar()
  return {
    x,
    y,
    trim: cut.w,
    /** how far the point lies inside the plain field of the wall */
    distance: side.min(y.sub(defaultBaseboardHeight)).min(top.sub(y)),
    /** the footprint of a pixel along x and y, and the larger of the two */
    pixel,
    step: pixel.x.max(pixel.y).max(0.00001),
    /** Where the point lies across the molding it is on, a band of the cornice, the plinth or the casing of an opening or the baseboard: how far from its nearer edge, and which way over the wall that distance grows. */
    molding: () => {
      const over = y.sub(top)
      const cornice = over.greaterThan(-0.001)
      const plinth = y.lessThan(openingPlinth.height + 0.001).and(opening.lessThan((openingPlinth.width + wallOpeningTrim) / 2 + 0.001))
      const door = opening.lessThan(wallOpeningTrim + 0.001)
      const [lower, upper] = corniceBands
      const drop = lower.drop + lower.height / 2 - (upper.drop + upper.height / 2)
      const low = over.lessThan((drop + lower.height) / 2)
      const pick = <Kind extends 'float' | 'vec2'>(band: Node<Kind>, foot: Node<Kind>, casing: Node<Kind>, baseboard: Node<Kind>): Node<Kind> => select(cornice, band, select(plinth, foot, select(door, casing, baseboard)))
      const along: Float = pick(select(low, over, over.sub(drop)) as Float, float(openingPlinth.height).sub(y), opening, y)
      const span = pick(select(low, float(lower.height), float(upper.height)) as Float, float(openingPlinth.height), float(wallOpeningTrim), float(defaultBaseboardHeight))
      const direction = pick(upward, upward.negate(), outward, upward)
      const back = span.sub(along)
      return {
        edge: along.min(back).toVar(),
        inward: direction.mul(select(along.lessThan(back), float(1), float(-1))),
        front: normalGeometry.z.smoothstep(0.9, 0.98),
      }
    },
  }
}
