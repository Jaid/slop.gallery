import type {Node} from 'three/webgpu'

import {exp, float, mix, smoothstep, step, uv, varying, vec3, vec4} from 'three/tsl'

import {roll} from '#src/lib/gallery/fusion/roll.ts'
import {bell} from '#src/portal_rings/lib/ringNodes.ts'

import FineVapor from './aftermaths/FineVapor.ts'
import Inhalation from './base/Inhalation.ts'
import {lungs} from './lib/lungs.ts'
import {rolled, yawed} from './lib/turns.ts'

/** for each alveolus the airway that leads there, its flash and the two bubbles it leaves */
const parts = 4

/** The airways of a lung, made of light. They fork three ways, five times over, and an alveolus lights up white at every fork. The ember breathes all of it in as it swells. The airways stay behind like breath on cold air, see {@link FineVapor}. */
export default class Alveoli extends Inhalation {
  constructor() {
    const alveoli = lungs()
    super('alveoli', alveoli.length * parts)
    this.leave(new FineVapor)
    const {material, rim, story, swell, tint} = this
    const from = this.seeds('airwayFrom', index => {
      const {at, reached} = alveoli[alveoli[Math.floor(index / parts)].parent]
      return [at.x, at.y, at.z, reached]
    })
    const to = this.seeds('airwayTo', index => {
      const {at, reached} = alveoli[Math.floor(index / parts)]
      return [at.x, at.y, at.z, reached]
    })
    const part = this.seeds('alveolusPart', index => {
      const alveolus = Math.floor(index / parts)
      return [index % parts, roll(alveolus, 6), roll(alveolus, 7), roll(alveolus, 8)]
    })
    const isAirway = step(part.x, 0.5)
    const isFlash = step(0.5, part.x).mul(step(part.x, 1.5))
    const isBubble = step(1.5, part.x)
    const out = to.xyz.length()
    const pull = this.fallen(out.mul(0.45).add(part.y.mul(0.3)))
    const turned = story.mul(0.58).add(swell.mul(0.2))
    const settle = (point: Node<'vec3'>) => {
      const {x, y, z} = rolled(yawed(point, turned), pull.mul(3))
      return this.at(x, y, z).mul(pull.oneMinus())
    }
    const since = story.sub(to.w)
    const opened = step(0, since)
    const flight = story.sub(from.w).div(to.w.sub(from.w).max(0.016))
    const path = to.xyz.sub(from.xyz)
    const airway = this.segment(settle(from.xyz), settle(from.xyz.add(path.mul(flight.clamp(0, 1)))), float(0.026))
    const flash = exp(since.max(0).mul(-15.4)).mul(opened)
    const waiting = opened.oneMinus().mul(smoothstep(0, 0.16, story))
    const burst = this.sprite(settle(to.xyz), waiting.mul(0.05).add(opened.mul(since.max(0).mul(0.58).min(0.07).add(0.12))))
    const spread = vec3(part.y.sub(0.5), part.z.sub(0.5), part.w.sub(0.5)).normalize().mul(part.x.sub(2.5).mul(2))
    const bubble = this.sprite(settle(to.xyz.add(spread.mul(exp(since.max(0).mul(-7)).oneMinus().mul(0.105)))), part.y.mul(0.02).add(0.042).mul(opened))
    material.positionNode = airway.mul(isAirway).add(burst.mul(isFlash)).add(bubble.mul(isBubble))
    // Few values cross over to the fragments, packed tight: a shader can only pass on sixteen.
    const flown = varying(vec4(step(0, flight).mul(step(0.001, out)), smoothstep(1.35, 1, flight), exp(since.max(0).mul(-1.54)).mul(0.62), smoothstep(0.55, 0, since)))
    const lit = varying(vec4(flash, waiting, smoothstep(0, 0.47, since), opened.mul(exp(since.max(0).negate()))))
    const kind = varying(vec4(isAirway, isFlash, isBubble, smoothstep(1, 0.8, pull)))
    const p = uv().sub(0.5).mul(2)
    const d = p.length()
    // The airways stay lit, so the whole lung hangs in the air until the ember breathes it in.
    const comet = smoothstep(0.35, 1, uv().x).pow(2).mul(flown.y).mul(2.3)
    const streak = mix(tint.mul(1.5), vec3(0.55, 1.4, 3.2), flown.w).mul(bell(p.y, 0.28).mul(comet.add(flown.z))).mul(flown.x)
    const ring = bell(d.sub(0.72), 0.07).mul(lit.x.sqrt()).mul(0.13)
    const white = bell(d, 0.14).mul(2.4).add(bell(d, 0.4).mul(0.3)).add(bell(p.x.mul(p.y), 0.008).mul(bell(d, 0.42)).mul(1.4)).mul(lit.x)
    const bud = tint.mul(bell(d, 0.38).mul(1.5).mul(lit.y))
    const blast = vec3(3, 2.7, 2.2).mul(white).add(rim.mul(ring)).add(bud)
    const ember = mix(vec3(3.4, 1.5, 0.3), tint.mul(2.5), lit.z).mul(bell(d, 0.27).mul(1.1).add(bell(d, 0.62).mul(0.12))).mul(lit.w)
    material.colorNode = streak.mul(kind.x).add(blast.mul(kind.y)).add(ember.mul(kind.z)).mul(kind.w)
  }
}
