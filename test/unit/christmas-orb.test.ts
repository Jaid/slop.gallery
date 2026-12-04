import {describe, expect, test} from 'bun:test'

import {frameBack} from '../../src/frames/base/PortraitFrame.ts'
import {frames} from '../../src/frames/index.ts'
import {frameShapeAttribute, ornamentMember} from '../../src/frames/lib/frameGeometry.ts'
import {graphicsProfiles} from '../../src/lib/rendering/graphicsMode.ts'
import GarlandLights from '../../src/moods/christmas/GarlandLights.ts'
import {moods} from '../../src/moods/index.ts'
import {branchReach, firDistance, firTiers, hangingClearance, nestledSink, snowHeight, snowMound, treeLayout, treeStar, trunk} from '../../src/orbs/christmas/tree.ts'
import {christmasOrb, randomOrbs} from '../../src/orbs/index.ts'
import {gingerbreadDancers, gingerbreadDone, gingerbreadGumdrops, gingerbreadOffset, gingerbreadPieces, hopAt, jig, landsAt} from '../../src/party_effects/gingerbread/flights.ts'
import {partyEffects} from '../../src/party_effects/index.ts'

type Point = readonly [number, number, number]
const length = ([x, y, z]: Point) => Math.hypot(x, y, z)
describe('Christmas Orb', () => {
  test('offers each of its frames across seeds and brings the gingerbread jig, gold foil and a garland of lights', () => {
    const ingredients = Array.from({length: 32}, (_, seed) => christmasOrb.ingredient(seed))
    const rolled = ingredients.flatMap(({contributions}) => contributions.filter(part => part.kind === 'frame').map(part => part.frame))
    expect(new Set(rolled)).toEqual(new Set(christmasOrb.frame))
    expect(christmasOrb.partyEffect(3)).toBe('gingerbread')
    expect(christmasOrb.canvasMaterial).toBe('isogilt')
    expect(moods[christmasOrb.mood].screen).toBeInstanceOf(GarlandLights)
    expect(randomOrbs).toContain(christmasOrb)
    expect(christmasOrb.prompt(5)).toStartWith(christmasOrb.premise)
  })
})
describe('Christmas tree in the glass', () => {
  const layout = treeLayout()
  const {baubles, fairyLights, presents} = layout
  test('reuses the tree’s layout', () => {
    expect(treeLayout()).toBe(layout)
  })
  test('stands within the glass, its tiers rising one out of the next to the star', () => {
    for (const [index, tier] of firTiers.entries()) {
      expect(tier.top).toBeGreaterThan(tier.base)
      const reach = tier.radius * (1 + branchReach)
      expect(Math.hypot(reach, tier.base)).toBeLessThan(0.98)
      if (index === 0) {
        continue
      }
      const below = firTiers[index - 1]
      expect(tier.base).toBeLessThan(below.top)
      expect(tier.base).toBeGreaterThan(below.base)
      expect(tier.radius).toBeLessThan(below.radius)
    }
    expect(firTiers[0].base).toBeGreaterThan(trunk.bottom)
    expect(trunk.top).toBeGreaterThan(firTiers[0].base)
    expect(trunk.bottom).toBeLessThan(snowHeight(0, 0))
    const star = treeStar.center
    expect(star[1]).toBeGreaterThan(firTiers.at(-1)!.top - treeStar.radius)
    expect(length(star) + treeStar.radius).toBeLessThan(0.98)
    expect(snowMound.center[1] + snowMound.radii[1]).toBeLessThan(firTiers[0].base)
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
describe('gingerbread jig', () => {
  test('stages all five kinds in one draw and keeps the portal open until the last crumb is gone', () => {
    const effect = partyEffects.gingerbread
    const sprites = effect.createSprites()
    try {
      expect(new Set(gingerbreadPieces.map(piece => piece.kind))).toEqual(new Set([0, 1, 2, 3, 4]))
      expect(gingerbreadPieces.filter(piece => piece.kind === 4)).toHaveLength(gingerbreadDancers.length * 6)
      expect(sprites.count).toBe(gingerbreadPieces.length)
      expect(effect.duration).toBe(gingerbreadDone)
      expect(effect.duration).toBeGreaterThanOrEqual(Math.max(...gingerbreadPieces.map(({delay, life}) => delay + life)))
      for (const [, up] of effect.extent(-1.5)) {
        expect(up).toBeGreaterThanOrEqual(-1.5)
      }
    } finally {
      sprites.dispose()
    }
  })
  test('lands every dancer and gumdrop on its spot on the floor, in wings clear of the ground a fusion’s result comes down on, before the jig begins', () => {
    const floor = -1.7
    for (const dancer of gingerbreadDancers) {
      expect(landsAt(dancer)).toBeLessThan(jig.start)
      expect(Math.abs(dancer.spot[0])).toBeGreaterThanOrEqual(0.9)
      const [along, up, out] = gingerbreadOffset(dancer, dancer.flight, floor)
      expect(along).toBeCloseTo(dancer.spot[0], 9)
      expect(up).toBeCloseTo(floor + dancer.size / 2, 9)
      expect(out).toBeCloseTo(dancer.spot[1], 9)
    }
    for (const gumdrop of gingerbreadGumdrops) {
      const [, up] = gingerbreadOffset(gumdrop, gumdrop.flight, floor)
      expect(up).toBeCloseTo(floor + gumdrop.size * 0.24, 9)
    }
    // Three dancers in each wing, and none in the middle.
    expect(gingerbreadDancers.filter(dancer => dancer.spot[0] < 0)).toHaveLength(3)
    expect(gingerbreadDancers.filter(dancer => dancer.spot[0] > 0)).toHaveLength(3)
  })
  test('hops its dancers in turn down the line and settles them into their pose by the jig’s end', () => {
    const halfway = jig.start + jig.beat / 2
    const hopping = gingerbreadDancers.find(dancer => dancer.beat === 0)!
    const waiting = gingerbreadDancers.find(dancer => dancer.beat === 0.5)!
    expect(hopAt(hopping, halfway)).toBeGreaterThan(0.04)
    expect(hopAt(waiting, halfway)).toBeCloseTo(0, 9)
    const end = jig.start + jig.beats * jig.beat
    for (const dancer of gingerbreadDancers) {
      expect(hopAt(dancer, end)).toBeCloseTo(0, 9)
      expect(hopAt(dancer, end + jig.beat)).toBe(0)
      const [along, up, out] = gingerbreadOffset(dancer, end - dancer.delay, -1.7)
      expect(along).toBeCloseTo(dancer.spot[0], 9)
      expect(out).toBeCloseTo(dancer.spot[1], 9)
      expect(up).toBeCloseTo(-1.7 + dancer.size / 2, 5)
    }
  })
})
