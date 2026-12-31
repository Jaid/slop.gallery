import type OrbContents from '#src/orbs/base/OrbContents.ts'
import type {PortalPalette} from './PortalCore.ts'
import type {PortalFrame} from './portalFrame.ts'

import hsl from 'okhsl'
import {Color, Group} from 'three/webgpu'

import {rolledInhalation} from '#src/inhalations/choice.ts'
import {inhalations} from '#src/inhalations/index.ts'
import {environmentSeed} from '#src/lib/gameSeed.ts'

import Spares from '../preparation/Spares.ts'
import Backdrop from './Backdrop.ts'
import PrismRipple from './impact/PrismRipple.ts'
import Pigment from './Pigment.ts'
import PortalCore from './PortalCore.ts'
import {momentRings} from './portalRings.ts'
import PortalSparks from './PortalSparks.ts'
import RealityWarp from './RealityWarp.ts'
import Tether from './Tether.ts'
import TetherTail from './TetherTail.ts'
import {rolledTrail} from './trails/choice.ts'
import {designs} from './trails/designs.ts'
import Ink from './trails/Ink.ts'

/** the portal’s own colors: a deep indigo heart, an electric blue swirl and a golden rim */
export const portalPalette = {
  core: hsl.integer(294, 80, 8),
  swirl: hsl.integer(232, 100, 73.8),
  rim: hsl.integer(85, 100, 88.5),
}
/** what a fizzling portal dies down to */
export const emberPalette = {
  core: hsl.integer(43, 100, 5),
  swirl: hsl.integer(37, 100, 62.3),
  rim: hsl.integer(59, 100, 78),
}

/** visuals made ahead for portals yet to open, see {@link PortalVisuals.prepare} */
const spares = new Spares<PortalVisuals>
/** Every portal, including the ones built ahead, warms only this environment’s inhalation and trail. */
const trail = rolledTrail(environmentSeed)
const Inhale = inhalations[rolledInhalation(environmentSeed)]

/** The palette of a portal tinted in `color`, like an orb’s glow: a darker heart, a brighter swirl and a rim close to white; the portal’s own without one. */
export function paletteOf(color?: number): PortalPalette {
  if (color === undefined) {
    return {
      core: new Color(portalPalette.core),
      swirl: new Color(portalPalette.swirl),
      rim: new Color(portalPalette.rim),
    }
  }
  const tint = new Color(color)
  return {
    core: tint.clone().multiplyScalar(0.1),
    swirl: tint.clone().offsetHSL(0, 0.1, 0.12),
    rim: tint.clone().lerp(new Color(hsl.integer(0, 0, 100)), 0.62),
  }
}

/**
 * Everything a fusion’s portal draws: the paint it opens in, its glowing disc and its sparks, and the parts only the intro shows, the inhalation and a tether and a trail for each of the two things orbiting it, or the intro and the climax, the warp, and what the landing leaves of the tethers, their tails. All but the tethers, their tails and the trails stand at the portal’s middle; those lay themselves out in the world.
 * The portal of a fusion with an orb whose contents it shows in its disc is made for those contents, see `PortalCore`.
 * At radius 0 and without energy, nothing shows, but every part still draws, which lets their pipelines compile behind the loading screen.
 * Every part has a material of its own, so new visuals build all their node graphs as they first draw: a portal builds none as it opens if it takes over visuals that were drawn ahead, see {@link prepare}.
 */
export default class PortalVisuals {
  /** Whether visuals {@link prepare} made for a portal showing the `contents` of an orb, or no contents without any, still wait for their portal. */
  static hasSpare(contents?: OrbContents) {
    return spares.some(spare => spare.core.contents === contents)
  }
  /** Whether {@link prepare} made the visuals and no portal took them yet. */
  static isSpare(visuals: PortalVisuals) {
    return spares.has(visuals)
  }
  /** Visuals for a portal yet to open, which shows the `contents` of an orb, if given any, kept for the next {@link take} of the same, which takes them over: drawn ahead by whoever prepares them, they build nothing as the portal opens. */
  static prepare(contents?: OrbContents, taken?: () => void) {
    const visuals = new PortalVisuals(contents)
    spares.put(visuals, taken)
    return visuals
  }
  /** Visuals for a portal opening now, which shows the `contents` of an orb, if given any: those {@link prepare} made for the same if any are left, otherwise new ones. */
  static take(contents?: OrbContents) {
    return spares.take(spare => spare.core.contents === contents) ?? new PortalVisuals(contents)
  }
  /** copies the room without what the portal holds, for the lens of its core */
  readonly backdrop = new Backdrop
  readonly core: PortalCore
  readonly inhalation = new Inhale
  /** the hung work’s paint, which circles until the portal opens in it */
  readonly pigment = new Pigment
  /** the ripple the strike that opened it sends out from where it struck the work */
  readonly ripple = new PrismRipple
  readonly root = new Group
  readonly sparks = new PortalSparks
  readonly tails = [new TetherTail(5.1), new TetherTail(17.3)]
  readonly tethers = [new Tether(5.1), new Tether(17.3)]
  readonly trails = [new Ink(trail, 0), new Ink(trail, 1)]
  readonly warp = new RealityWarp
  private readonly middle = new Group

  constructor(contents?: OrbContents) {
    this.core = new PortalCore(momentRings, contents)
    for (const ink of this.trails) {
      designs[trail](ink)
    }
    this.root.name = 'fusion'
    this.middle.add(this.warp, this.core, this.sparks, this.inhalation, this.pigment)
    this.root.add(this.backdrop, this.middle, ...this.trails, ...this.tethers, ...this.tails, this.ripple)
  }

  dispose() {
    this.backdrop.dispose()
    this.core.dispose()
    this.sparks.dispose()
    this.warp.dispose()
    this.inhalation.dispose()
    this.pigment.dispose()
    this.ripple.dispose()
    for (const part of Iterator.concat(this.tethers, this.tails, this.trails)) {
      part.dispose()
    }
  }

  paint({core, rim, swirl}: PortalPalette) {
    this.core.uniforms.core.value.copy(core)
    for (const part of [this.pigment, this.ripple]) {
      part.paint({
        core,
        rim,
        swirl,
      })
    }
    for (const {uniforms} of [this.core, this.sparks, ...this.tethers, ...this.tails, ...this.trails]) {
      uniforms.rim.value.copy(rim)
      uniforms.swirl.value.copy(swirl)
    }
  }

  /** Moves the disc and the sparks to the portal’s middle and fits its paint and its inhalation to the room and the latter to the fusion’s hue. */
  place(frame: PortalFrame, color = portalPalette.swirl) {
    this.middle.position.fromArray(frame.center)
    this.inhalation.place(frame)
    this.pigment.place(frame)
    this.inhalation.paint(color)
  }
}
