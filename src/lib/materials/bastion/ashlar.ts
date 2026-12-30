import type {Float, Masonry} from './masonry.ts'

import hsl from 'okhsl'
import {color, float, hash, mix, select, vec2, vec3} from 'three/tsl'

import {visibleDetail} from '../filters.ts'
import {bed, rolls} from './masonry.ts'

/** Heavy, roughly squared limestone with occasional pairs of shallower stones making up a course. Larger, cooler flags, split along the bedding plane, underfoot. */
export default function ashlar(sheet: Masonry) {
  const {p, floor, pixel, rock, cut, sand, warp, noise} = sheet
  const q = p.add(warp).toVar()
  const course = span(q.y, select(floor, float(0.79), float(0.51)), float(4231))
  const row = course.index.add(300).mul(4096)
  const shift = hash(row).mul(1.7)
  const run = q.x.add(shift)
  const stone = span(run, select(floor, float(0.98), float(0.89)), row)
  const cell = vec2(stone.index, course.index)
  const split = rolls(cell)
  const divide = course.low.add(course.size.mul(split(1).mul(0.29).add(0.35)))
  const pair = course.size.greaterThan(select(floor, float(0.61), float(0.49))).and(split(2).lessThan(select(floor, float(0.49), float(0.33))))
  const over = pair.and(q.y.greaterThan(divide))
  const random = rolls(cell, select(over, float(2), float(1)))
  const side = run.sub(stone.low).min(stone.high.sub(run))
  const end = q.y.sub(course.low).min(course.high.sub(q.y)).min(select(pair, q.y.sub(divide).abs(), float(1)))
  // Blow the corners off some stones, all the way back to their flat faces.
  const diagonal = side.add(end).sub(random(3).pow(2).mul(rock.r.mul(0.07).add(0.049))).mul(Math.SQRT1_2)
  const edge = side.min(end).min(diagonal).max(0).toVar()
  const offset = vec2(random(4), random(5))
  const atSplit = p.div(1.63).add(rock.rg.mul(0.028))
  const flake = noise(atSplit, offset)
  const planeSlope = sheet.splitSlope(atSplit.add(offset), vec2(1 / 1.63), vec3(0.0014, 0.0035, 0.0033))
  const layers = noise(vec2(p.x.mul(0.43), p.y.mul(2.2).add(rock.r.mul(0.043)).add(cut.r.mul(0.018))), offset.yx)
  const fleck = noise(p.mul(4.76).add(cut.rg.mul(0.038)), offset)
  // Clay-rich, ocher beds give way to the occasional lead-gray lens. The flags show much more of the gray.
  const cool = random(6).add(rock.g.mul(0.12)).add(select(floor, float(0.31), float(-0.22))).smoothstep(0.18, 0.84)
  const buff = mix(color(hsl.integer(73, 16, 48)), color(hsl.integer(88, 14, 60)), random(7))
  const gray = mix(color(hsl.integer(210, 7, 44)), color(hsl.integer(149, 5, 57)), random(7))
  const tone = mix(buff, gray, cool)
  const bedding = layers.g.mul(0.18).add(layers.r.mul(0.18)).mul(random(8).add(0.29))
  const oxide = flake.g.add(layers.g.mul(0.45)).add(fleck.g.mul(0.32)).smoothstep(0.18, 0.87)
  const fossil = fleck.g.add(sand.a.mul(0.36)).smoothstep(0.44, 0.81)
  const pits = fleck.r.mul(0.5).add(sand.b.mul(0.39)).sub(sand.g).smoothstep(0.38, 0.9)
  const mottling = flake.r.mul(0.19).add(flake.g.mul(0.24)).add(bedding).add(cut.g.mul(0.17)).add(fleck.a.mul(0.17)).add(fossil.mul(0.31)).sub(pits.mul(0.42))
  // A discontinuous hairline split parallel to the bed.
  const thread = layers.r.add(layers.g.mul(0.24)).add(fleck.g.mul(0.12))
  const seam = thread.abs().smoothstep(0.005, 0.062).oneMinus().mul(flake.r.smoothstep(0.16, 0.65)).mul(visibleDetail(pixel, 0.017))
  const body = tone.mul(mottling.add(1).clamp(0.42, 1.74)).mul(vec3(0.05, 0.18, 0.34).mul(oxide).oneMinus()).mul(seam.mul(-0.42).add(1))
  // Broad split planes and patches of point dressing. The bedding wears through faster than the shell fragments in it.
  const plane = flake.b.mul(0.0033).add(flake.g.mul(0.0035)).add(rock.r.mul(0.0045)).add(layers.r.mul(0.001))
  const picks = cut.b.mul(0.00156).add(cut.g.mul(0.0014)).add(sand.g.mul(0.00021)).sub(pits.mul(0.00058)).sub(seam.mul(0.00036))
  const wear = rock.g.mul(0.55).add(0.5)
  const worked = edge.add(cut.g.mul(0.024)).smoothstep(0.018, 0.052).mul(random(10).mul(0.6).add(0.39))
  // Short, feathered chisel bruises survive on just the smoother shoulders. The rubbing underfoot has effaced them.
  const pickAxis = vec2(p.x.add(p.y.mul(0.59)), p.y.sub(p.x.mul(0.59)))
  const scoring = noise(pickAxis.mul(vec2(1.81, 9.7)).add(cut.rg.mul(0.023)), offset.yx)
  const strokes = scoring.r.smoothstep(0.28, 0.69).mul(cut.r.smoothstep(-0.04, 0.59)).mul(visibleDetail(pixel, 0.018)).mul(worked.oneMinus()).mul(select(floor, float(0), float(1)))
  const dressing = plane.mul(random(10).mul(0.6).add(0.55)).sub(strokes.mul(0.00094)).add(picks.mul(worked.mul(wear).add(0.17)).mul(visibleDetail(pixel, 0.015)))
  return bed(sheet, {
    edge,
    joint: select(floor, float(0.005), float(0.0086)),
    bevel: wear.mul(0.011).add(0.012),
    loss: random(9).mul(0.029).add(0.011),
    body: body.mul(strokes.mul(-0.21).add(1)),
    average: color(hsl.integer(98, 6, 51)).rgb,
    trim: color(hsl.integer(90, 8, 52)).rgb,
    mortar: select(floor, color(hsl.integer(93, 10, 32)), color(hsl.integer(87, 13, 53))).rgb,
    relief: dressing.mul(select(floor, float(0.42), float(1))),
    slope: planeSlope.mul(random(10).mul(0.6).add(0.55)).add(sheet.cutSlope.mul(worked.mul(wear).add(0.26))).mul(select(floor, float(0.46), float(1))),
    roughness: select(floor, wear.mul(0.24).add(0.49), wear.mul(0.11).add(0.76)).add(cut.g.mul(0.11)),
    random,
  })
}

/** Each dividing line can wander up to a third of a pitch. Only the nearest nominal line can cross the sample. */
function span(distance: Float, pitch: Float, seed: Float) {
  const t = distance.div(pitch)
  const near = t.round()
  const seam = (i: Float) => i.add(hash(i.add(2048).add(seed)).sub(0.5).mul(0.64))
  const index = select(t.lessThan(seam(near)), near.sub(1), near).toVar()
  const low = seam(index).mul(pitch)
  const high = seam(index.add(1)).mul(pitch)
  return {
    index,
    low,
    high,
    size: high.sub(low),
  }
}
