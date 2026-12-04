import type {Node} from 'three/webgpu'

import {float, mix, select, smoothstep, vec2, vec4} from 'three/tsl'

import {christmasColors} from '#src/lib/materials/christmasColors.ts'
import {coverage, rgb} from '#src/orbs/lib/fill.ts'

import {knotHeight} from './score.ts'

type Point = Node<'vec2'>
type Scalar = Node<'float'>

/** Signed inside an ellipse, in units of its minor radius. */
const ellipse = (offset: Point, rx: number, ry: number) => float(1).sub(offset.div(vec2(rx, ry)).length()).mul(Math.min(rx, ry))
const stripe = (distance: Scalar, width: number) => distance.div(width).pow2().negate().exp()

/** A turned brass handbell seen slightly from below: a dark hollow behind its rolled lip, a striker that moves separately from the shell and a bow tied through the eye at its crown. */
export default function bellFace(p: Point, hand: Scalar, swing: Scalar, clapper: Scalar, accent: Scalar) {
  const {x, y} = p
  const gold = rgb(christmasColors.gold)
  const warm = rgb(christmasColors.warm)
  const deep = rgb(christmasColors.goldDeep)
  // The waist flares into a skirt below and closes in a domed shoulder above.
  const h = y.add(0.49).div(0.9).clamp()
  const shoulder = h.sub(0.64).max(0).div(0.36).pow2().oneMinus().max(0).sqrt()
  const radius = h.oneMinus().pow(3.6).mul(0.365).add(0.33).mul(shoulder)
  const side = radius.sub(x.abs()).min(float(0.41).sub(y)).min(y.add(0.49))
  const mouth = p.sub(vec2(0, -0.49))
  const rim = ellipse(mouth, 0.695, 0.142)
  const shell = coverage(side.max(rim))
  // Two long reflections turn across the brass with the swing, bending around the waist and the shoulder.
  const nx = x.div(radius.max(0.05)).clamp(-1, 1)
  const nz = nx.pow2().oneMinus().max(0).sqrt()
  const mirror = nx.add(swing.mul(0.42)).add(h.sub(0.5).pow2().mul(0.6))
  const light = stripe(mirror.add(0.46), 0.26).add(stripe(mirror.sub(0.81), 0.1).mul(0.75))
  const glint = stripe(mirror.add(0.62), 0.075).mul(0.75).add(stripe(mirror.sub(0.84), 0.036).mul(0.52))
  const edgeLight = nz.oneMinus().pow2().mul(accent)
  const brass = mix(deep.mul(0.29), gold, light.clamp()).add(warm.mul(glint)).add(gold.mul(nz.mul(0.13))).add(warm.mul(edgeLight))
  // A fired-enamel collar follows the bell round, with gilt lozenges between two raised wires.
  const enamel = select(hand.greaterThan(0), rgb(christmasColors.red), rgb(christmasColors.firLight))
  const belt = y.add(0.22).sub(nz.mul(0.075))
  const tile = nx.asin().mul(2.9).add(0.5).fract().sub(0.5).abs()
  const lozenge = coverage(float(0.039).sub(tile.mul(0.17)).sub(belt.abs()))
  const lacquer = enamel.mul(light.mul(0.85).add(0.52)).add(warm.mul(glint.mul(0.23)))
  let body = mix(brass, mix(lacquer, gold.mul(1.3), lozenge), coverage(float(0.064).sub(belt.abs())))
  body = mix(body, deep.mul(0.64).add(warm.mul(light.add(0.22))), coverage(float(0.011).sub(belt.abs().sub(0.078).abs())))
  // The turned lip and its dark interior make the clapper readable even against a bright wall.
  const inset = ellipse(mouth, 0.648, 0.103)
  const lipLight = smoothstep(-0.49, -0.37, y).mul(0.75).add(light.mul(0.85)).add(0.48)
  body = mix(body, gold.mul(lipLight.add(accent.mul(0.55))), coverage(rim))
  body = mix(body, deep.mul(nz.mul(0.13).add(0.06)).add(warm.mul(stripe(mouth.y.add(0.084), 0.02).mul(0.28))), coverage(inset))
  // The brass ball swings on a rod of fixed length pivoted inside the crown, emerging from behind the near rim.
  const drop = float(0.92 ** 2).sub(clapper.pow2()).sqrt()
  const bead = p.sub(vec2(clapper, float(0.31).sub(drop)))
  const exposed = coverage(inset.max(mouth.y.negate()))
  const ringer = coverage(float(0.107).sub(bead.length())).mul(exposed)
  const rod = x.sub(clapper.mul(float(0.31).sub(y).div(drop)))
  const stem = coverage(float(0.029).sub(rod.abs()).min(bead.y)).mul(exposed)
  const rodLight = stripe(rod.add(0.01), 0.014).mul(smoothstep(-0.57, -0.43, y).oneMinus())
  body = mix(body, deep.mul(rodLight.add(0.22)), stem)
  const lit = bead.sub(vec2(-0.032, 0.035)).length()
  const bronze = deep.mul(0.28).add(gold.mul(smoothstep(0.01, 0.12, lit).oneMinus())).add(warm.mul(stripe(lit, 0.022)))
  body = mix(body, bronze, ringer)
  // Two real openings in the bow loops, a pinched knot and two fork-cut ends of satin over the shoulder.
  const bow = vec2(x.abs(), y.sub(knotHeight))
  const loop = vec2(bow.x.mul(0.92).add(bow.y.mul(0.39)), bow.y.mul(0.92).sub(bow.x.mul(0.39)))
  const outer = ellipse(loop.sub(vec2(0.244, 0.012)), 0.263, 0.138)
  const eyelet = ellipse(loop.sub(vec2(0.264, 0.043)), 0.147, 0.052)
  const loops = outer.min(eyelet.negate())
  const down = bow.y.negate()
  const edge = bow.x.sub(down.mul(0.76).add(down.mul(10).sin().mul(0.033)).add(0.035)).abs()
  const tail = float(0.079).sub(edge).min(down).min(edge.mul(0.9).add(0.265).sub(down))
  const knot = ellipse(vec2(bow.x.add(bow.y.mul(0.14)), bow.y), 0.092, 0.082)
  const outlines = loops.max(tail).max(knot)
  const ribbon = coverage(outlines)
  // Contact shade beneath the folds where the tails lie against the bell’s shoulder.
  body = body.mul(smoothstep(-0.046, 0.005, tail).mul(-0.46).add(1))
  const fold = select(loops.greaterThan(tail), stripe(loop.y.add(0.046), 0.065), stripe(edge.sub(0.052), 0.023))
  const satin = enamel.mul(fold.mul(1.25).add(0.55)).add(warm.mul(fold.pow(3).mul(0.13)))
  const cinchLight = stripe(x.add(bow.y.mul(0.34)).add(0.024), 0.028)
  const cinch = enamel.mul(cinchLight.add(0.46)).add(warm.mul(cinchLight.mul(0.18)))
  const fabric = mix(satin, cinch, coverage(knot)).mul(smoothstep(0, 0.024, outlines).mul(0.38).add(0.62))
  // A small gilt bail shows between the loops, with the wall visible through it.
  const bail = coverage(float(0.019).sub(ellipse(p.sub(vec2(0, 0.47)), 0.082, 0.135).abs()))
  const metal = shell.max(stem).max(ringer)
  const withBail = mix(body, gold.mul(1.25), bail.mul(metal.oneMinus()))
  return vec4(mix(withBail, fabric, ribbon), metal.max(bail).max(ribbon))
}
