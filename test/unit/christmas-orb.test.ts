import {describe, expect, test} from 'bun:test'

import {frameBack} from '../../src/frames/base/PortraitFrame.ts'
import {frames} from '../../src/frames/index.ts'
import {frameShapeAttribute, ornamentMember} from '../../src/frames/lib/frameGeometry.ts'
import {graphicsProfiles} from '../../src/lib/rendering/graphicsMode.ts'
import GarlandLights from '../../src/moods/christmas/GarlandLights.ts'
import {moods} from '../../src/moods/index.ts'
import {culledFirDistance, firBranches, firDistance, firExtent, firLeader, firOutline, firWhorls, hangingClearance, leaderBottom, leaderDistance, nestledSink, snowHeight, treeLayout, treeStar, trunk, twigRolls, twigVariety, whorlDistance, whorlMargin, whorlRows} from '../../src/orbs/christmas/tree.ts'
import {christmasOrb, randomOrbs} from '../../src/orbs/index.ts'
import {partyEffects} from '../../src/party_effects/index.ts'
import {bulbBehind, bulbCount, bulbSpacing, dissolution, dissolveJitter, emergence, headDistance, jingleBellsTune, leadLength, lightsDone, lightsSparks, lightsTiming, lightTree, pathLength, pathPoint, pathStep, sparkOffset, stringPoint, treeLift, treeSpin, treeTurning} from '../../src/party_effects/lights/flights.ts'

type Point = readonly [number, number, number]
const length = ([x, y, z]: Point) => Math.hypot(x, y, z)
describe('Christmas Orb', () => {
  test('offers each of its frames across seeds and brings its fairy lights, blinking lights and a garland of lights', () => {
    const ingredients = Array.from({length: 32}, (_, seed) => christmasOrb.ingredient(seed))
    const rolled = ingredients.flatMap(({contributions}) => contributions.filter(part => part.kind === 'frame').map(part => part.frame))
    expect(new Set(rolled)).toEqual(new Set(christmasOrb.frame))
    expect(christmasOrb.partyEffect(3)).toBe('lights')
    expect(christmasOrb.canvasMaterial).toBe('blinking')
    expect(moods[christmasOrb.mood].screen).toBeInstanceOf(GarlandLights)
    expect(randomOrbs).toContain(christmasOrb)
  })
  test('asks for the decorated picture with its Christmas bulbs switched off and a light map of them on transparency, which the director looks for, the same in every environment', () => {
    const prompt = christmasOrb.prompt()
    expect(prompt).toStartWith('Please make a Christmas-themed variant of this image\n\nYour output should be two images\n\n## image 1\n\n')
    expect(prompt).toContain('All the Christmas light bulbs in this image should be turned off.')
    expect(prompt).toContain('## image 2')
    expect(prompt).toContain('should be transparent')
    expect(prompt).toEndWith('No need to paint the glow around the solid objects – that is handled by the engine')
    const instructions = [0, 1, 7].map(seed => christmasOrb.ingredient(seed).contributions.find(part => part.kind === 'instruction'))
    expect(instructions).toEqual([0, 1, 7].map(() => ({
      kind: 'instruction',
      instruction: prompt,
      separate: christmasOrb.separate,
    })))
  })
})
describe('Christmas tree in the glass', () => {
  const layout = treeLayout()
  const {baubles, fairyLights, presents} = layout
  const extent = firExtent()
  test('reuses the tree’s layout and its branches', () => {
    expect(treeLayout()).toBe(layout)
    expect(firBranches()).toBe(firBranches())
    expect(firExtent()).toBe(extent)
  })
  test('stands within the glass and above the snow, its whorls rising one above the next, each spreading less far, up to the star', () => {
    const {cone, down, reaches, up} = extent
    for (const [index, whorl] of firWhorls.entries()) {
      // every needle of the whorl, as far out and up or down as they reach, inside the glass
      const reach = reaches[index]
      expect(Math.hypot(reach.out, whorl.height - reach.down)).toBeLessThan(0.98)
      expect(Math.hypot(reach.out, whorl.height + reach.up)).toBeLessThan(0.98)
      expect(reach.up).toBeLessThanOrEqual(up)
      expect(reach.down).toBeLessThanOrEqual(down)
      if (index > 0) {
        expect(whorl.height).toBeGreaterThan(firWhorls[index - 1].height)
        expect(reach.out).toBeLessThan(reaches[index - 1].out)
      }
      expect(whorl.first).toBe(index === 0 ? 0 : firWhorls[index - 1].first + firWhorls[index - 1].branches)
    }
    expect(firBranches()).toHaveLength(firWhorls.at(-1)!.first + firWhorls.at(-1)!.branches)
    // the lowest needles clear of the snow out to where they reach
    expect(firWhorls[0].height - reaches[0].down).toBeGreaterThan(snowHeight(0, 0))
    expect(trunk.bottom).toBeLessThan(snowHeight(0, 0))
    expect(trunk.top).toBeLessThan(firOutline.top)
    const star = treeStar.center
    expect(star[1] - treeStar.radius).toBeLessThan(firOutline.top)
    expect(star[1]).toBeGreaterThan(firOutline.top)
    expect(length(star) + treeStar.radius).toBeLessThan(0.98)
    expect(cone.apex).toBeGreaterThan(firOutline.top)
  })
  test('lets the shader look at no more than two whorls at any height, finding the needles near the point as the full field does, and bounding the rest by where they lie', () => {
    const {cone, down, reaches, up} = extent
    expect(up + down + 2 * (whorlRows.stray + whorlMargin)).toBeLessThan(2 * whorlRows.spacing)
    // Points all through the cone round the fir, in a fixed pseudo-random spread.
    const points = Array.from({length: 40_000}, (_, index) => {
      const roll = (seed: number) => {
        const value = Math.sin(index * 12.9898 + seed * 78.233) * 43_758.5453
        return value - Math.floor(value)
      }
      const y = trunk.bottom + roll(1) * (cone.apex - trunk.bottom)
      const out = Math.sqrt(roll(2)) * cone.slope * (cone.apex - y)
      const angle = roll(3) * Math.PI * 2
      return [Math.cos(angle) * out, y, Math.sin(angle) * out] as const
    })
    let near = 0
    for (const point of points) {
      const [x, y, z] = point
      const out = Math.hypot(x, z)
      const exact = firDistance(point)
      const {distance} = culledFirDistance(point)
      // Near the needles, it finds the same as the full field.
      if (exact < whorlMargin) {
        near++
        expect(distance).toBeCloseTo(exact, 9)
      }
      // Whatever lies among the needles of a whorl lies in the box it bounds them by, and among those of the leader in its cylinder.
      for (const [index, whorl] of firWhorls.entries()) {
        if (whorlDistance(whorl, x, y, z) > 0) {
          continue
        }
        expect(out).toBeLessThanOrEqual(reaches[index].out + 1e-9)
        expect(y).toBeLessThanOrEqual(whorl.height + reaches[index].up + 1e-9)
        expect(y).toBeGreaterThanOrEqual(whorl.height - reaches[index].down - 1e-9)
      }
      if (leaderDistance(point) > 0) {
        continue
      }
      expect(out).toBeLessThanOrEqual(firLeader.reach + firLeader.thickness)
      expect(y).toBeGreaterThanOrEqual(leaderBottom - firLeader.thickness)
    }
    expect(near).toBeGreaterThan(1000)
  })
  test('rolls every twig’s length alike in the GPU’s single precision', () => {
    // every operation rounded to single precision, as the shader takes them
    const f = Math.fround
    const triangle = (value: number) => f(Math.abs(f(f(2) * f(value - Math.floor(value))) - 1))
    let worst = 0
    for (let branch = 0; branch < firBranches().length; branch++) {
      for (let blade = 0; blade < 4; blade++) {
        for (let station = -2; station < 48; station++) {
          const first = triangle(f(f(f(branch * f(twigRolls.branch)) + f(blade * f(twigRolls.blade))) + f(station * f(twigRolls.station))))
          const roll = f(f(f(branch * 128) + f(blade * 32)) + station)
          const single = triangle(f(f(first * f(13.37)) + f(roll * f(0.0123))))
          worst = Math.max(worst, Math.abs(single - twigVariety(branch, blade, station)))
        }
      }
    }
    expect(worst).toBeLessThan(0.01)
  })
  test('hangs its baubles inside the glass, clear of each other and in among the outer needles only as far as they may sink', () => {
    expect(baubles.length).toBeGreaterThan(1)
    for (const [index, bauble] of baubles.entries()) {
      expect(length(bauble.position) + bauble.radius).toBeLessThan(0.98)
      // a hanging one clear of the outline, a nestled one sinking no further in than it may
      const sink = bauble.hook > 0 ? -hangingClearance : bauble.radius * nestledSink
      expect(firDistance(bauble.position) - bauble.radius).toBeGreaterThanOrEqual(-sink - 1e-3)
      expect(bauble.position[1] - bauble.radius).toBeGreaterThan(snowHeight(bauble.position[0], bauble.position[2]))
      for (const other of baubles.slice(index + 1)) {
        const apart = Math.hypot(other.position[0] - bauble.position[0], other.position[1] - bauble.position[1], other.position[2] - bauble.position[2])
        expect(apart).toBeGreaterThan(bauble.radius + other.radius)
      }
    }
  })
  test('winds its fairy lights round the tree within the glass, close to the needles, rising as they go', () => {
    expect(fairyLights.length).toBeGreaterThan(1)
    for (const light of fairyLights) {
      expect(length(light.position)).toBeLessThan(0.95)
      expect(Math.abs(firDistance(light.position))).toBeLessThan(0.05)
    }
    expect(fairyLights.at(-1)!.position[1]).toBeGreaterThan(fairyLights[0].position[1])
  })
  test('stands its presents on the snow inside the glass, clear of the trunk', () => {
    expect(presents).not.toBeEmpty()
    for (const {center, half} of presents) {
      const corner = Math.hypot(Math.abs(center[0]) + Math.max(...half), center[1] + half[1], Math.abs(center[2]) + Math.max(...half))
      expect(corner).toBeLessThan(0.98)
      expect(center[1] - half[1]).toBeLessThan(snowHeight(center[0], center[2]))
      expect(Math.hypot(center[0], center[2]) - Math.max(half[0], half[2]) * Math.SQRT2).toBeGreaterThan(trunk.radius)
    }
  })
})
describe('Garland frame', () => {
  const garland = frames.garland
  test('keeps its garland, holly, lights and bow in front of its lacquer and within its reach, and every graphics mode gets the same frame', () => {
    for (const [width, height] of [[1.2, 0.8], [0.6, 0.6], [3, 2]]) {
      const geometries = [...new Set(Object.values(graphicsProfiles).map(profile => profile.frameTriangles))].map(budget => garland.createGeometry(width, height, budget))
      try {
        const [geometry] = geometries
        for (const other of geometries.slice(1)) {
          expect(other.getAttribute('position').count).toBe(geometry.getAttribute('position').count)
        }
        const position = geometry.getAttribute('position')
        const shape = geometry.getAttribute(frameShapeAttribute)
        const materials = new Set(geometry.groups.map(group => group.materialIndex))
        expect(materials).toEqual(new Set(garland.materials.keys()))
        for (let index = 0; index < position.count; index++) {
          expect(Math.abs(position.getX(index))).toBeLessThanOrEqual(width / 2 + garland.reach + 1e-6)
          expect(Math.abs(position.getY(index))).toBeLessThanOrEqual(height / 2 + garland.reach + 1e-6)
          expect(position.getZ(index)).toBeLessThanOrEqual(garland.front + 1e-6)
          expect(position.getZ(index)).toBeGreaterThanOrEqual(frameBack - 1e-6)
          if (shape.getX(index) >= ornamentMember && position.getZ(index) > garland.imageDepth) {
            // No ornament in front of the image reaches in over it.
            expect(Math.max(Math.abs(position.getX(index)) - width / 2, Math.abs(position.getY(index)) - height / 2)).toBeGreaterThan(0)
          }
        }
      } finally {
        for (const geometry of geometries) {
          geometry.dispose()
        }
      }
    }
  })
})
describe('fairy lights', () => {
  const effect = partyEffects.lights
  const floor = -1.7
  test('draws its wire, every bulb, its star and every spark in one draw and keeps the portal open until the last spark is gone', () => {
    const sprites = effect.createSprites()
    try {
      expect(bulbCount).toBeGreaterThan(40)
      expect(sprites.count).toBe(Math.ceil(pathLength / (bulbSpacing / 2)) + bulbCount + 1 + lightsSparks.length)
      expect(effect.duration).toBe(lightsDone)
      expect(lightsDone).toBeGreaterThanOrEqual(Math.max(lightsTiming.dissolving[1], ...lightsSparks.map(({delay, life}) => delay + life)))
      // over soon after the star bursts
      expect(lightsDone - lightsTiming.dissolving[1]).toBeLessThan(1.3)
    } finally {
      sprites.dispose()
    }
  })
  test('lays its path out in even steps from the origin round and round the tree up to the star, its bulbs all along it', () => {
    expect(pathPoint(0).slice(0, 3)).toEqual([0, 0, 0])
    expect(pathPoint(0)[3]).toBe(0)
    expect(pathPoint(leadLength)[3]).toBeCloseTo(1, 3)
    expect(pathPoint(pathLength)[3]).toBe(1)
    let previous = pathPoint(0)
    for (let along = pathStep; along <= pathLength; along += pathStep) {
      const point = pathPoint(along)
      expect(Math.hypot(point[0] - previous[0], point[1] - previous[1], point[2] - previous[2])).toBeLessThanOrEqual(pathStep + 1e-6)
      previous = point
    }
    // The star sits on the tree’s axis above its last turn, as near as the last whole step of its path comes.
    const [side, up, out] = pathPoint(pathLength)
    expect(Math.hypot(side, up - lightTree.top - lightTree.crown, out - lightTree.axis)).toBeLessThan(pathStep)
    // the last bulb, farthest behind the star, down the lead just short of the origin
    expect(pathLength - bulbCount * bulbSpacing).toBeGreaterThan(0)
    expect(pathLength - bulbCount * bulbSpacing).toBeLessThan(leadLength)
  })
  test('the star leads the string out of the origin up to the top of the tree by the beat the tune crowns it on and waits there through the chorus, the string coming out bit by bit behind it', () => {
    const [windFrom, windTo] = lightsTiming.winding
    expect(headDistance(windFrom)).toBe(0)
    expect(headDistance(windTo)).toBeCloseTo(pathLength, 9)
    expect(headDistance(lightsTiming.glowing)).toBeCloseTo(pathLength, 9)
    expect(headDistance(lightsDone)).toBeCloseTo(pathLength, 9)
    for (let seconds = windFrom; seconds < windTo; seconds += 0.05) {
      expect(headDistance(seconds + 0.05)).toBeGreaterThan(headDistance(seconds))
    }
    for (const behind of [0.5, 3, pathLength - 0.1]) {
      expect(headDistance(emergence(behind))).toBeCloseTo(behind, 6)
    }
    // the tune crowns the tree on “jin-gle all the way”, lights it all up on its long last note, and the star bursts as it ends
    const notes = jingleBellsTune.map(({at}) => at)
    expect(notes.some(at => Math.abs(at - windTo) < 1e-9)).toBe(true)
    expect(notes.at(-1)).toBeCloseTo(lightsTiming.glowing, 9)
    const last = jingleBellsTune.at(-1)!
    expect(last.at + last.length).toBeCloseTo(lightsTiming.dissolving[1], 9)
  })
  test('the tree dissolves once it is all lit up, from its foot up, the string in pieces and every bulb into motes of its own that float up off it, before the star bursts last', () => {
    const [from, to] = lightsTiming.dissolving
    expect(from).toBeGreaterThan(lightsTiming.glowing)
    const moments = Array.from({length: Math.floor(pathLength / 0.01) + 1}, (_, index) => {
      const along = index * 0.01
      return {
        along,
        up: pathPoint(along)[1],
        moment: dissolution(along),
      }
    })
    for (const {moment} of moments) {
      expect(moment).toBeGreaterThanOrEqual(from)
      expect(moment).toBeLessThan(to)
    }
    // From the foot up, give or take how unevenly it breaks up.
    const foot = moments.filter(({up}) => up < lightTree.base + 0.1)
    const top = moments.filter(({up}) => up > lightTree.top - 0.1)
    expect(Math.max(...foot.map(({moment}) => moment))).toBeLessThan(Math.min(...top.map(({moment}) => moment)))
    expect(Math.max(...moments.map(({moment}) => moment)) - Math.min(...moments.map(({moment}) => moment))).toBeGreaterThan(to - from - dissolveJitter)
    // In pieces: neighbors along the string go at different moments.
    expect(Math.abs(dissolution(5) - dissolution(5.07))).toBeGreaterThan(0.01)
    // Every bulb bursts into motes where it is as it dissolves, which float up; the wire’s dust too.
    const motes = lightsSparks.filter(({gravity}) => gravity < 0)
    expect(motes.length).toBeGreaterThanOrEqual(bulbCount * 2)
    for (let bulb = 0; bulb < bulbCount; bulb++) {
      const along = pathLength - bulbBehind(bulb)
      expect(motes.some(({spawn}) => Math.abs(spawn - along) < 1e-9)).toBe(true)
    }
    for (const mote of motes) {
      expect(mote.delay).toBeGreaterThanOrEqual(dissolution(mote.spawn) - 1e-9)
      expect(mote.delay).toBeLessThanOrEqual(dissolution(mote.spawn) + 0.05 + 1e-9)
      expect(sparkOffset(mote, mote.life, floor)[1]).toBeGreaterThan(sparkOffset(mote, 0, floor)[1])
    }
    // carried round the way the tree turns
    expect(treeTurning(from)).toBeGreaterThan(0)
    expect(treeTurning(from)).toBeCloseTo((treeSpin(from + 1e-4) - treeSpin(from - 1e-4)) / 2e-4, 3)
  })
  test('the tree stands round the portal, turning only once the star crowns it, and keeps its foot clear of a floor however high it lies', () => {
    expect(treeSpin(lightsTiming.winding[1])).toBe(0)
    expect(treeSpin(lightsTiming.dissolving[0])).toBeGreaterThan(0)
    for (const level of [-2.05, floor, -1.1, -0.6]) {
      const lift = treeLift(level)
      expect(lightTree.base + lift).toBeGreaterThanOrEqual(level + lightTree.clearance - 1e-9)
      for (let along = leadLength; along <= pathLength; along += 0.1) {
        for (const spin of [0, 1, 2.5]) {
          const [side, up, out] = stringPoint(along, spin, level)
          // round the tree’s axis, within its foot’s radius, and between its foot and the star
          expect(Math.hypot(side, out - lightTree.axis)).toBeLessThanOrEqual(lightTree.radius + 1e-3)
          expect(up).toBeGreaterThanOrEqual(level + lightTree.clearance - 1e-3)
        }
      }
    }
    // The origin stays where it is: the lead is plugged into it whatever the tree does.
    expect(stringPoint(0, 2, -0.6)).toEqual([0, 0, 0])
  })
  test('throws its sparks off the string where it lies and drops them no lower than the floor, and tells where it reaches, never below the floor', () => {
    for (const spark of lightsSparks) {
      expect(spark.delay).toBeGreaterThanOrEqual(0)
      expect(spark.life).toBeGreaterThan(0)
      for (const share of [0, 0.5, 1]) {
        const [, up] = sparkOffset(spark, spark.life * share, floor)
        expect(up).toBeGreaterThanOrEqual(floor)
      }
    }
    const extent = effect.extent(floor)
    expect(extent.length).toBeGreaterThan(100)
    expect(Math.min(...extent.map(([, up]) => up))).toBeGreaterThanOrEqual(floor)
    // the star at the top of the tree, the tree’s widest turn and the sparks at the end of their flights
    const box = [0, 1, 2].map(axis => [Math.min(...extent.map(point => point[axis])), Math.max(...extent.map(point => point[axis]))])
    const points = [stringPoint(pathLength, 0, floor), ...[0, 1, 2, 3].map(spin => stringPoint(leadLength + 0.2, spin, floor)), ...lightsSparks.map(spark => sparkOffset(spark, spark.life, floor))]
    for (const point of points) {
      for (const [axis, value] of point.entries()) {
        expect(value).toBeGreaterThanOrEqual(box[axis][0] - 1e-9)
        expect(value).toBeLessThanOrEqual(box[axis][1] + 1e-9)
      }
    }
  })
})
