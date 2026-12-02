import type PromptOrb from './base/PromptOrb.ts'
import type {OrbId} from './lib/orbIds.ts'

import ChristmasOrb from './christmas/ChristmasOrb.ts'
import FrostOrb from './frost/FrostOrb.ts'
import HalloweenOrb from './halloween/HalloweenOrb.ts'
import HorrorOrb from './horror/HorrorOrb.ts'
import ImpastoOrb from './impasto/ImpastoOrb.ts'
import {randomOrbIds} from './lib/orbIds.ts'
import PaintOrb from './paint/PaintOrb.ts'
import SpookOrb from './spook/SpookOrb.ts'
import {transparentOrb} from './transparent/TransparentOrb.ts'

/** the radius of every orb’s ball, in meters */
export const orbRadius = 0.14
/** the sphere every orb’s ball is: its radius and how many segments it has round its equator and from pole to pole */
export const orbGeometry: [radius: number, around: number, along: number] = [orbRadius, 96, 64]
/** the mass of every orb, in kg: a hollow ball of glass a little over 3 mm thick, which everything that strikes, pushes or is struck by an orb, like the Knottingham panes, goes by, and which throws are tuned around (`referenceMass` of `throwMotion.ts`) */
export const orbMass = 2

const themed = {
  frost: new FrostOrb,
  halloween: new HalloweenOrb,
  horror: new HorrorOrb,
  impasto: new ImpastoOrb,
  paint: new PaintOrb,
  spook: new SpookOrb,
  christmas: new ChristmasOrb,
} as const satisfies {[Id in Exclude<OrbId, 'transparent'>]: PromptOrb & {readonly id: Id}}
export const {christmas: christmasOrb, frost: frostOrb, halloween: halloweenOrb, horror: horrorOrb, impasto: impastoOrb, paint: paintOrb, spook: spookOrb} = themed
/** the orbs that rework a work by a prompt of their own */
export const promptOrbs = Object.freeze(Object.values(themed))
export const orbs = [...promptOrbs, transparentOrb] as const
/** the Vesper’s exhibits in their seed-zero order, shuffled together on other seeds */
export const randomOrbs = Object.freeze(randomOrbIds.map(id => themed[id]))

export type {default as Orb} from './base/Orb.ts'
export {transparentOrb} from './transparent/TransparentOrb.ts'
