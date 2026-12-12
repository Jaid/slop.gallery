import type {Tween, TweenCurve} from '#src/lib/tweens.ts'
import type {Node} from 'three/webgpu'

import {clamp, fade} from 'math'
import {float, smoothstep} from 'three/tsl'

import {coastRate, ease} from '#src/lib/tweens.ts'

import {coasted, handover, settling} from '../lib/ringNodes.ts'

/** what a portal ring is drawn from in the portal’s glow, a quad that faces the camera */
export type RingInputs = {
  /** seconds since its shockwave left the rim */
  age: Node<'float'>
  /** the angle round the disc’s middle, in radians */
  angle: Node<'float'>
  /** seconds the portal is open */
  clock: Node<'float'>
  /** seconds it lives by itself, unless the next shockwave takes over before: its lifetime, as much longer or shorter as the feel has its moment’s life */
  life: Node<'float'>
  /** the radius in meters of the disc it leaves, as the disc was the moment it left the rim, as it would be drawn by itself, for its parts that are a size in meters rather than in radii, so they scale along with the rest of it */
  radius: Node<'float'>
  /** how far from the portal’s middle, in radii of its own circle: the disc as it was the moment it left the rim, as much bigger or smaller as its way from its start radius to its end radius has it drawn, see {@link PortalRing.travel} */
  rho: Node<'float'>
  rim: Node<'color'>
  /** how fast it leaves the rim by itself, in radii of its own circle per second, to run its own way in as long as its moment’s way takes, see {@link PortalRing.speedFor} */
  speed: Node<'float'>
  /** how bright it is, as the strength of the shockwave it draws: 2 for the landing’s, less for the other moments’ */
  strength: Node<'float'>
  swirl: Node<'color'>
  /** seconds after it left the rim that the next shockwave takes over from it, over the last {@link handover} of which it dies away its own way, or far more than it lives if the portal foresees none to */
  until: Node<'float'>
}

/** how far a ring’s way from its start radius to its end radius may run for it to keep to the disc as it is, in radii of the disc: held still, it keeps to it wholly, and the further it runs, the more it lets go of it, until it runs in radii of the disc as it was the moment it left */
const letGo = 0.2
/** the fewest seconds a way takes, so a ring that runs it at once still has a pace of its own */
const quickest = 0.01

/** the way a moment’s shockwave runs: from where its body leaves to where it comes to rest, each a share of the radius of the disc it leaves, along the curve of its tween over its duration */
export type RingWay = Tween & {
  /** seconds its body takes to run its way: by when it has come to its end, or 95% of the way there for one coasting, as a ring does by itself */
  duration: number
  end: number
  start: number
}

/**
 * How the shockwave of one of a fusion’s moments looks, like the ring of silk’s landing: a ring of light of its own in the portal’s glow, which leaves the rim and comes to rest beyond it. Every portal of a game draws the one each moment has, see `src/lib/gallery/fusion/portalRings.ts`.
 * By itself, its body leaves the rim and comes to rest {@link reach} radii beyond it, along its own {@link curve}; its moment’s way has it run from a start radius to an end radius instead, along a tween of its own over as many seconds, drawn bigger or smaller about the portal’s middle so it keeps its proportions to the circle its body lies on, its own way run as fast as to take as long (see {@link travel}).
 * The portal draws only one at a time: it fades out by itself as its life ends, but if the next shockwave takes over before, it dies away its own way over the last {@link handover} seconds before, never popping away (see {@link ending}).
 * It builds its nodes only once the glow asks for them, so a page compiles the ones it draws and no other.
 */
export default abstract class PortalRing {
  /** how its body runs its own way by itself: coasting to a halt */
  readonly curve: TweenCurve = 'coast'
  /** a sentence or two on what it looks like */
  abstract readonly description: string
  abstract readonly id: string
  /** seconds after its shockwave left the rim by which it has faded out by itself, from when the glow no longer draws it, which its moment’s life stretches or shrinks */
  abstract readonly lifetime: number
  /** how fast its body leaves the rim, as a share of its shockwave’s speed */
  readonly pace: number = 1
  /** how far beyond the rim its body comes to rest by itself, in radii of its own circle */
  readonly reach: number = settling
  /** whether its body runs on past the end of a linear way at the pace it got there with, as the Shockwave runs on until it has faded out, rather than stopping there */
  readonly runsOn: boolean = false
  abstract readonly title: string

  /** How far it has died away as the next shockwave takes over from it, its own way, from 0 until the last {@link handover} seconds before to 1 as the next one leaves the rim, by when nothing of it may show. */
  protected ending({age, until}: RingInputs) {
    return smoothstep(until.sub(handover), until, age)
  }

  /** Its light in the portal’s glow, which takes the place of its moment’s shockwave for as long as that is the latest; nothing for a shockwave like any other, which the glow draws anyway. */
  abstract glow(inputs: RingInputs): Node<'vec3'> | undefined

  /** How much of it is left `age` seconds after its shockwave left the rim, fading out from `from` seconds on until it is gone as its life ends, both as much later or sooner as its life is longer or shorter than its lifetime. */
  protected left({age, life}: RingInputs, from: number) {
    return float(1).sub(smoothstep(life.mul(from / this.lifetime), life, age))
  }

  /** How much of the portal shows through this ring, from 0 to 1. Only rings that cover it build a mask, once on the disc and once on the glow, both in the ring’s coordinates. */
  mask?(inputs: RingInputs): Node<'float'>

  /** The way it runs by itself, leaving the rim at `speed` radii a second: from the rim to its reach, along its own curve. */
  ownWay(speed: number): RingWay {
    return {
      curve: this.curve,
      duration: this.speedFor(1) / speed,
      elasticness: 0,
      end: 1 + this.reach,
      start: 1,
      superellipse: 1,
    }
  }

  /** How far along its own way its body has come by itself `age` seconds after it left the rim at `speed` radii a second: 0 on the rim, nearing 1 as it comes to rest {@link reach} radii beyond it, as its nodes have it run ({@link travelled}). */
  progress(age: number, speed: number) {
    return 1 - Math.exp(-age * speed * this.pace / this.reach)
  }

  /** What is left of it as it dies away the next shockwave taking over, `ending` as far as {@link ending} tells, once its own way of dying away has done what it does: all of it over the first half of its handover, nothing as it ends. */
  protected remains(ending: Node<'float'>) {
    return float(1).sub(smoothstep(0.5, 1, ending))
  }

  /** How fast its body leaves the rim by itself, in radii of its own circle per second, to run its own way in `duration` seconds: to come 95% of the way to its reach by then, braking to a halt, as its nodes run it. */
  speedFor(duration: number) {
    return coastRate * this.reach / (this.pace * duration)
  }

  /**
   * Where its body lies `age` seconds after it left the rim, on its `way` from its start to its end, in radii of the disc it left, as far along it as the way’s tween has come; how much bigger or smaller than by itself it is drawn about the portal’s middle, so it keeps its proportions to the circle its body lies on; and how fast it runs its own way meanwhile, in as long as the way takes, which its nodes run it at.
   * Along its own curve from `s` to `s` times one plus its reach, it is drawn `s` times as big all along. Held still, it keeps to the disc as it is now, `swell` times the disc it left, so at a start and an end of 1 it stays on the rim however the disc swells or shrinks; the further its way runs, the more it lets go of that disc, and from a fifth of a radius on, it runs in radii of the disc as it was the moment it left.
   */
  travel(age: number, way: RingWay, swell = 1) {
    const {end, start} = way
    const duration = Math.max(way.duration, quickest)
    const speed = this.speedFor(duration)
    const share = age / duration
    const along = this.runsOn && way.curve === 'linear' ? share : ease(way, share)
    const holding = 1 - fade(clamp(Math.abs(end - start) / letGo, 0, 1))
    const body = (start + (end - start) * along) * (1 + (swell - 1) * holding)
    return {
      body,
      speed,
      zoom: body / (1 + this.reach * this.progress(age, speed)),
    }
  }

  /** How far beyond the rim its body has come by itself, in radii of its own circle, slowing to a halt {@link reach} radii out, as {@link progress} tells. */
  protected travelled({age, speed}: RingInputs) {
    return coasted(age, this.pace === 1 ? speed : speed.mul(this.pace), this.reach)
  }
}
