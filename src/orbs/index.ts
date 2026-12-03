import type {BufferGeometry} from 'three/webgpu'

import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {IcosahedronGeometry} from 'three/webgpu'

import ChristmasOrb from './christmas/ChristmasOrb.ts'
import FrostOrb from './frost/FrostOrb.ts'
import HalloweenOrb from './halloween/HalloweenOrb.ts'
import HorrorOrb from './horror/HorrorOrb.ts'
import ImpastoOrb from './impasto/ImpastoOrb.ts'
import PaintOrb from './paint/PaintOrb.ts'
import SpookOrb from './spook/SpookOrb.ts'
import {transparentOrb} from './transparent/TransparentOrb.ts'

/** the radius of every orb’s ball, in meters */
export const orbRadius = 0.14
/** how many more pieces each edge of the icosahedron the ball is cut from is cut into: 7220 triangles of about one size all over, none further than 0.12 mm inside the sphere */
const orbDetail = 18
/** the mass of every orb, in kg: a hollow ball of glass a little over 3 mm thick, which everything that strikes, pushes or is struck by an orb, like the Knottingham panes, goes by, and which throws are tuned around (`referenceMass` of `throwMotion.ts`) */
export const orbMass = 2

export const christmasOrb = new ChristmasOrb
export const frostOrb = new FrostOrb
export const halloweenOrb = new HalloweenOrb
export const horrorOrb = new HorrorOrb
export const impastoOrb = new ImpastoOrb
export const paintOrb = new PaintOrb
export const spookOrb = new SpookOrb
/** the orbs that rework a work by a prompt of their own */
export const promptOrbs = [christmasOrb, frostOrb, halloweenOrb, horrorOrb, impastoOrb, paintOrb, spookOrb] as const
export const orbs = [...promptOrbs, transparentOrb] as const
/** the orbs that turn up at random where nothing asks for a kind of its own, on the Vesper’s five pedestals, which every other seed draws five of; never the Horror Orb, which only the hatchet calls up, steering the Forge’s alchemy machine to it, nor the Transparent Orb, which only the alchemy machine’s holder keeps and a prompt orb’s fusion leaves; in the default environment, the pedestals stand the first five in this order */
export const randomOrbs = [spookOrb, halloweenOrb, impastoOrb, paintOrb, frostOrb, christmasOrb] as const

let ball: BufferGeometry | undefined
/**
 * The ball every orb is, a single geometry shared by all of them and made when the first one asks for it.
 *
 * The glass shades the sphere itself wherever the ball covers it, so the ball only gives an orb its outline. Cut from an icosahedron, its triangles are about one size all over, where a sphere of rings round two poles would crowd them with slivers and take two thirds more triangles to keep as close to the sphere.
 */
export function orbBall() {
  if (!ball) {
    const faces = new IcosahedronGeometry(orbRadius, orbDetail)
    // Every face comes with corners of its own; welded, six of them share a vertex.
    ball = mergeVertices(faces)
    faces.dispose()
  }
  return ball
}

export type {default as Orb} from './base/Orb.ts'
export {transparentOrb} from './transparent/TransparentOrb.ts'
