import type {Scalar} from './Ink.ts'
import type Ink from './Ink.ts'
import type {Light} from './nodes.ts'

import {mix, sin, smoothstep, vec3} from 'three/tsl'

import {unit} from '#src/portal_rings/lib/patterns.ts'

import {bell, line} from './Ink.ts'
import {aside, facing, gone} from './nodes.ts'

type Tint = readonly [number, number, number]

/** How far a tail has opened, from 0 at the comet to 1: in straight lines like an arrowhead until it is about `over` old, and hardly any wider from then on. */
export const arrow = (age: Scalar, over: number): Scalar => {
  const share = age.div(over)
  return share.div(share.pow(4).add(1).pow(0.25))
}
/** The glowing head of a comet, right behind the ingredient. */
export const coma = (age: Scalar, y: Scalar, tint: Tint): Light => vec3(...tint).mul(bell(age, 0.03).mul(bell(y, 0.05)).mul(1.8))
/** Grains of ice up to `reach` meters beside the stroke, which flash as they tumble. */
export function ice(ink: Ink, {colors, density, reach}: {
  colors: readonly [Tint, Tint]
  density: number
  reach: number
}) {
  ink.stamps(density, () => {}, ({p, dice, age, center, axis}) => {
    const heat = age.mul(0.35).add(ink.dry)
    const rank = dice.w.pow(6)
    const tumble = unit(sin(dice.z.mul(60).add(ink.clock.mul(dice.y.mul(9).add(9))))).pow(3).mul(1.5).add(0.14)
    const grain = bell(p.length(), 0.26).mul(2.8).add(line(p.y, 0.03).mul(bell(p.x, 0.4)).add(line(p.x, 0.03).mul(bell(p.y, 0.4))).mul(rank.mul(3).add(0.2)))
    return {
      shift: aside({
        axis,
        center,
      }).mul(dice.x.pow(1.5).mul(2).sub(1).mul(reach)).add(facing(p.mul(rank.mul(0.032).add(0.0088)))),
      color: mix(vec3(...colors[0]), vec3(...colors[1]), smoothstep(0.35, 0.65, dice.y)).mul(grain).mul(tumble).mul(gone(heat, dice.w.mul(0.32).add(0.62), 0.2)),
    }
  })
}
