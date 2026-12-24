import type {Node} from 'three/webgpu'

import {abs, cos, dot, float, mix, mx_noise_float, sin, smoothstep, step, uv, varying, vec2, vec3} from 'three/tsl'

import {roll} from '#src/lib/gallery/fusion/roll.ts'
import {bell, turn} from '#src/portal_rings/lib/ringNodes.ts'

import Aftermath from '../base/Aftermath.ts'
import {carried} from '../lib/carried.ts'
import {pitched, rolled} from '../lib/turns.ts'

const planets = 7
/** the one with a ring of its own */
const ringed = 4
/** The size of its orbit in meters, where on it the lap begins, and its place from the ember outward. */
const worldOf = (index: number) => [0.46 + index * 0.185, (index * 2.39996 + roll(index, 1)) % turn, index / (planets - 1)] as const
/** Its own size in meters, what it is made of, whether it has a ring, and how its orbit leans. */
const looksOf = (index: number) => [0.085 + 0.08 * roll(index, 3) + (index === ringed ? 0.05 : 0), roll(index, 4), Number(index === ringed), roll(index, 5) - 0.5] as const
/** the grains each orbit is drawn with, and those its planet crumbles into */
const lane = 1700
const debris = 800
const each = 1 + lane + debris

/** An orrery. Its orbits are drawn with grains of silver, and seven worlds of gas, rock and ice make their last lap on them. Each plows through its orbit and stirs it up into a wake, which curls and settles. Once round, the planet itself crumbles along a glowing edge and drifts off as dust. */
export default class DustOrrery extends Aftermath {
  constructor() {
    super('dust-orrery', planets * each)
    const {aftermath, material, rim, shown, tint} = this
    const planetOf = (i: number) => Math.floor(i / each)
    // First the planet, then its orbit, then its crumbs.
    const kindOf = (i: number) => (i % each ? (i % each <= lane ? 1 : 2) : 0)
    const world = this.seeds('world', i => [...worldOf(planetOf(i)), kindOf(i)])
    const looks = this.seeds('looks', i => looksOf(planetOf(i)))
    const dice = this.seeds('grainDice', i => [kindOf(i) === 1 ? (i % each - 1 + roll(i, 6)) / lane : roll(i, 6), roll(i, 7), roll(i, 8), roll(i, 9)])
    const isLane = step(world.w.sub(1).abs(), 0.5)
    const isCrumb = step(1.5, world.w)
    const isPlanet = isLane.add(isCrumb).oneMinus()
    const way = this.lap(world, aftermath)
    const lasts = world.z.mul(0.42).add(0.53)
    const body = this.orbit(world, looks, way)
    const time = aftermath.mul(0.9).add(1)
    // When the planet came past a grain: the lap’s easing turned round.
    const share = dice.x
    const passed = share.mul(-2.4).add(2.56).sqrt().negate().add(1.6).div(1.2).mul(lasts)
    const since = aftermath.sub(passed)
    const free = since.max(0)
    const stirred = free.mul(-4.5).exp().oneMinus()
    const around = dice.y.mul(turn)
    const beside = this.right.mul(sin(around)).add(this.upward.mul(sin(around.add(1.57))))
    const rest = this.orbit(world, looks, share).add(beside.mul(dice.z.sub(0.5).mul(0.012)))
    const wake = this.orbit(world, looks, share.add(stirred.mul(dice.w.mul(0.035).add(0.008)))).add(beside.mul(stirred.mul(dice.z.pow(2)).mul(looks.x.mul(0.95))))
    const dust = carried(mix(rest, wake, step(0, since)), stirred.mul(dice.z.mul(0.16).add(0.07)), time, 2.1)
    // Where a crumb broke off the surface.
    const up = dice.x.mul(2).sub(1)
    const flat = up.pow2().oneMinus().sqrt()
    const skin = this.right.mul(sin(around).mul(flat)).add(this.upward.mul(up)).add(this.normal.mul(sin(around.add(1.57)).mul(flat)))
    const crumbles = lasts.mul(0.84)
    const eaten = smoothstep(crumbles, crumbles.add(0.15), aftermath)
    const breaks = crumbles.add(dice.z.mul(0.13))
    const off = aftermath.sub(breaks)
    const flown = off.max(0).mul(-6).exp().oneMinus()
    const last = this.orbit(world, looks, this.lap(world, breaks))
    const crumb = carried(last.add(skin.mul(looks.x.mul(flown.mul(0.9).add(1)))), flown.mul(0.2), time, 2.1)
    const grain = dice.w.pow(4).mul(0.011).add(0.0108)
    material.positionNode = this.sprite(body, looks.x.mul(4)).mul(isPlanet).add(this.sprite(dust, grain).mul(isLane)).add(this.sprite(crumb, grain).mul(isCrumb))
    const p = uv().sub(0.5).mul(2)
    const q = p.mul(2)
    const toward = varying(vec2(dot(body, this.right), dot(body, this.upward)).negate().normalize())
    const lost = varying(eaten)
    const own = varying(looks)
    const globe = this.globe(q, toward, own, lost).add(this.hoop(q, toward, lost).mul(own.z))
    const silver = mix(rim, tint, 0.3)
    const gold = vec3(2.6, 1.45, 0.6)
    const twinkle = sin(aftermath.mul(dice.z.mul(40).add(30)).add(dice.w.mul(90))).mul(0.5).add(0.5).pow(3).mul(1.5).add(0.5)
    // A wave of light runs ahead of each planet and stays bright right behind it.
    const near = bell(since, 0.03).mul(2.2)
    const settled = smoothstep(dice.y.mul(0.34).add(0.17), 0.02, free)
    const laneLit = mix(1.15, twinkle.mul(settled).mul(2.4), step(0, since)).add(near)
    const crumbLit = step(0, off).mul(smoothstep(dice.y.mul(0.12).add(0.1), 0.01, off)).mul(twinkle).mul(1.7)
    const color = varying(mix(mix(silver, rim.mul(1.3), near.saturate()), mix(gold, rim, dice.y.sqrt()), isCrumb).mul(mix(laneLit, crumbLit, isCrumb)))
    const speck = color.mul(bell(p.length(), 0.4))
    material.colorNode = mix(speck, globe, isPlanet).mul(varying(smoothstep(1, 0.95, aftermath))).mul(shown)
  }

  /** How a planet looks up close, `q` from its middle in radii: gas in bands, rock with craters or ice with cracks, turning, lit by the ember from the direction given, under a thin air. It comes apart from `eaten` 0 to 1 along a glowing edge. */
  private globe(q: Node<'vec2'>, toward: Node<'vec2'>, looks: Node<'vec4'>, eaten: Node<'float'>) {
    const {rim, tint} = this
    const r = q.length()
    const front = r.mul(r).oneMinus().max(0).sqrt()
    const normal = vec3(q.x, q.y, front)
    const spin = this.aftermath.mul(1.5).add(looks.y.mul(40))
    const ground = vec3(normal.x.mul(cos(spin)).add(normal.z.mul(sin(spin))), normal.y.add(normal.x.mul(0.22)), normal.z.mul(cos(spin)).sub(normal.x.mul(sin(spin))))
    const seed = looks.y.mul(50)
    const coarse = mx_noise_float(ground.mul(2.1).add(seed))
    const fine = mx_noise_float(ground.mul(6.7).add(seed))
    const bands = sin(ground.y.mul(15).add(coarse.mul(2.4)).add(fine.mul(0.9))).mul(0.5).add(0.5)
    const gas = mix(vec3(1.75, 1.02, 0.5), vec3(1.4, 1.2, 0.95), bands).mul(fine.mul(0.2).add(0.95))
    const rock = mix(vec3(1.5, 0.72, 0.38), rim.mul(1.15), smoothstep(-0.25, 0.4, coarse)).mul(smoothstep(0, 0.17, abs(fine)).mul(0.5).add(0.55))
    const ice = mix(rim.mul(1.35), tint.mul(1.2), bell(abs(coarse.add(fine.mul(0.4))), 0.085)).mul(0.95)
    const surface = mix(mix(rock, ice, step(0.36, looks.y)), gas, step(0.66, looks.y).max(looks.z))
    const sun = vec3(toward.mul(0.86), 0.42)
    const day = smoothstep(-0.12, 0.72, dot(normal, sun))
    const inside = smoothstep(1, 0.95, r)
    const air = mix(tint, rim, 0.35).mul(bell(r.sub(1.01), 0.075)).mul(smoothstep(-0.5, 0.9, dot(q, toward))).mul(0.7)
    const crumbs = coarse.mul(0.34).add(fine.mul(0.3)).add(mx_noise_float(ground.mul(17).add(seed)).mul(0.2)).add(0.5)
    const gone = eaten.mul(1.3).sub(0.15)
    const left = smoothstep(gone, gone.add(0.05), crumbs)
    const edge = bell(crumbs.sub(gone), 0.024).mul(step(0.001, eaten))
    return surface.mul(surface).mul(day.mul(0.82).add(0.02)).mul(left).add(vec3(2.3, 1.25, 0.5).mul(edge)).mul(inside).add(air.mul(eaten.oneMinus()))
  }

  /** The rings round the one that has them, finely grooved, in the planet’s shadow on the far side. */
  private hoop(q: Node<'vec2'>, toward: Node<'vec2'>, eaten: Node<'float'>) {
    const tilted = vec2(q.x.mul(0.92).add(q.y.mul(0.39)), q.y.mul(0.92).sub(q.x.mul(0.39)))
    const e = vec2(tilted.x, tilted.y.mul(3.6)).length()
    const grooves = sin(e.mul(64)).mul(0.22).add(sin(e.mul(27).add(1)).mul(0.2)).add(0.75)
    const wide = smoothstep(1.3, 1.36, e).mul(smoothstep(1.94, 1.86, e)).mul(bell(e.sub(1.71), 0.026).oneMinus())
    const behind = step(0, tilted.y).mul(smoothstep(1.02, 0.97, q.length())).oneMinus()
    const shade = smoothstep(0.95, 1.12, abs(q.x.mul(toward.y).sub(q.y.mul(toward.x)))).max(step(0, dot(q, toward))).mul(0.85).add(0.15)
    const crumbs = mx_noise_float(vec3(tilted.mul(vec2(6, 21)), 3)).mul(0.5).add(0.5)
    const gone = eaten.mul(1.3).sub(0.15)
    return mix(this.rim, vec3(1.5, 1.05, 0.6), 0.4).mul(grooves).mul(wide).mul(behind).mul(shade).mul(smoothstep(gone, gone.add(0.1), crumbs)).mul(0.85)
  }

  /** How far round it has come by a moment of the aftermath, from 0 to 1. Kepler has the outer ones take their time. */
  private lap(world: Node<'vec4'>, moment: Node<'float'>) {
    const lap = moment.div(world.z.mul(0.42).add(0.53)).saturate()
    return mix(lap, lap.mul(lap.oneMinus().add(1)), 0.6)
  }

  /** The point a share of the way round its orbit. */
  private orbit(world: Node<'vec4'>, looks: Node<'vec4'>, share: Node<'float'>) {
    const angle = world.y.add(share.mul(turn)).add(this.swell.mul(0.4))
    const {x, y, z} = rolled(pitched(vec3(cos(angle).mul(world.x), 0, sin(angle).mul(world.x)), looks.w.mul(0.16).add(0.46)), float(-0.27))
    return this.at(x, y, z)
  }
}
