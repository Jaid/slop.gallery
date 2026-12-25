import type {WoodFinish} from '../src/main.ts'

import {expect, test} from 'bun:test'

import {float} from 'three/tsl'
import {DataTexture, Mesh, Vector4} from 'three/webgpu'

import WoodMaterial, {attributeGrain, createWoodGraph, setEnvironmentSeed, timbers, woodGraph} from '../src/main.ts'
import {drawnSeedTurn, seedTurn} from '../src/seeds.ts'
import {ringAverage} from '../src/WoodUniforms.ts'

const finishes = Object.values(timbers).map((timber): WoodFinish => ({
  timber,
  roughness: 0.5,
}))
test('every timber shares one graph and one program key', () => {
  const materials = finishes.map(finish => new WoodMaterial(finish))
  const keys = new Set(materials.map(material => material.customProgramCacheKey()))
  expect(keys.size).toBe(1)
  for (const material of materials) {
    expect(material.graph).toBe(materials[0].graph)
    expect(material.colorNode).toBe(materials[0].colorNode)
    expect(material.type).toBe('WoodMaterial')
  }
})
test('a new finish only writes uniforms', () => {
  const material = new WoodMaterial({
    timber: timbers.pine,
    roughness: 0.6,
  })
  const key = material.customProgramCacheKey()
  const {colorNode, normalNode} = material
  const finish = {
    timber: timbers.burlWalnut,
    roughness: 0.3,
    gloss: 0.9,
    stain: 0xFF_EE_DD,
    reflections: 0.8,
  } satisfies WoodFinish
  material.finish = finish
  expect(material.customProgramCacheKey()).toBe(key)
  expect(material.colorNode).toBe(colorNode)
  expect(material.normalNode).toBe(normalNode)
  expect(material.finish).toBe(finish)
  expect(material.name).toBe(finish.timber.title)
  expect(material.envMapIntensity).toBe(finish.reflections)
  expect(material.wood.surface).toEqual(new Vector4(0.3, 0.9, 0.1, 1))
  expect(material.wood.features).toEqual(new Vector4(0, 0, finish.timber.burl, 0))
  expect(material.wood.dark.getHex()).toBe(timbers.burlWalnut.dark)
  expect(material.wood.stain.getHex()).toBe(finish.stain)
  // The grain’s scale is a uniform too, and must be positive.
  material.finish = {
    ...finish,
    scale: 0.4,
  }
  expect(material.customProgramCacheKey()).toBe(key)
  expect(material.wood.surface.w).toBe(0.4)
  expect(() => {
    material.finish = {
      ...finish,
      scale: 0,
    }
  }).toThrow(RangeError)
  expect(material.finish.scale).toBe(0.4)
  expect(material.wood.surface.w).toBe(0.4)
  // So is the figure’s seed, a whole number that turns every piece’s value, and none for seed 0.
  expect(material.wood.seed.x).toBe(0)
  material.finish = {
    ...finish,
    seed: 3,
  }
  expect(material.customProgramCacheKey()).toBe(key)
  expect(material.wood.seed.x).toBeCloseTo(3 * 0.61803398875 % 1, 9)
  material.finish = {
    ...finish,
    seed: -1,
  }
  expect(material.wood.seed.x).toBeCloseTo(1 - 0.61803398875, 9)
  expect(() => {
    material.finish = {
      ...finish,
      seed: 1.5,
    }
  }).toThrow(RangeError)
})
test('features a timber lacks are switched off, and defaults fill in what it leaves out', () => {
  const material = new WoodMaterial({
    timber: timbers.walnut,
    roughness: 0.5,
  })
  expect(material.wood.features).toEqual(new Vector4(0, 0, 0, 0))
  expect(material.wood.stain.getHex()).toBe(0xFF_FF_FF)
  expect(material.wood.figure).toEqual(new Vector4(0.7, 0.1, timbers.walnut.pores, 1))
  expect(material.envMapIntensity).toBe(0.6)
  const [frequency, exponent, average, meander] = material.wood.rings.toArray()
  expect(frequency).toBe(timbers.walnut.rings)
  expect(meander).toBe(timbers.walnut.meander ?? 6)
  expect(exponent).toBeCloseTo(1 + (timbers.walnut.ringFineness ?? 0.5) * 6, 9)
  expect(average).toBeCloseTo(ringAverage(exponent))
})
test('the late wood fades to the average of its wave', () => {
  expect(ringAverage(1)).toBeCloseTo(0.5)
  // The mean of ((1 + sin)/2)ⁿ is C(2n, n) / 4ⁿ.
  expect(ringAverage(2)).toBeCloseTo(6 / 16)
  expect(ringAverage(4)).toBeCloseTo(70 / 256)
})
test('every axis shares one graph, which the baked grain doesn’t', () => {
  const along = (['x', 'y', 'z', 'level'] as const).map(grain => new WoodMaterial(finishes[0], {grain}))
  const baked = new WoodMaterial(finishes[0])
  for (const material of along) {
    expect(material.graph).toBe(along[0].graph)
    expect(material.customProgramCacheKey()).toBe(along[0].customProgramCacheKey())
  }
  expect(along[0].graph).toBe(woodGraph('x'))
  expect(baked.graph).not.toBe(along[0].graph)
  expect(along.map(material => material.wood.axis.toArray())).toEqual([[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]])
})
test('boards share one graph whatever their layout, tell the layout they were laid by, and reject boards without a size', () => {
  const layout = {
    axis: 'x',
    width: 0.2,
    length: [1, 3],
    bevel: 0.003,
    seam: 0.002,
    seed: 5,
    seamColor: 0x22_11_08,
  } as const
  const floor = new WoodMaterial(finishes[0], {boards: layout})
  const ceiling = new WoodMaterial(finishes[1], {
    boards: {
      ...layout,
      axis: 'z',
      seed: 9,
    },
  })
  expect(ceiling.graph).toBe(floor.graph)
  expect(floor.graph).toBe(woodGraph('boards'))
  expect(floor.wood.boards).toEqual(new Vector4(0.2, 1, 3, 0.003))
  expect(floor.wood.boardFrame).toEqual(new Vector4(1, 0, 0, 1))
  expect(ceiling.wood.boardFrame).toEqual(new Vector4(0, 1, 1, 0))
  expect(ceiling.wood.joints.y).toBe(1_000_003 + 9 * 7919)
  expect(ceiling.wood.joints.z).toBe(0)
  expect(floor.wood.layout).toBe(layout)
  const unboarded = new WoodMaterial(finishes[0])
  expect(unboarded.wood.layout).toBeUndefined()
  expect(() => new WoodMaterial(finishes[0], {
    boards: {
      ...layout,
      width: 0,
    },
  })).toThrow(RangeError)
  expect(() => new WoodMaterial(finishes[0], {
    boards: {
      ...layout,
      length: [3, 1],
    },
  })).toThrow(RangeError)
  expect(() => new WoodMaterial(finishes[0], {
    boards: {
      ...layout,
      length: [1, Infinity],
    },
  })).toThrow(RangeError)
})
test('boards line walls on the same graph, upright, unbroken and turned on level faces', () => {
  const lining = new WoodMaterial(finishes[0], {
    boards: {
      axis: 'x',
      angle: Math.PI / 2,
      walls: 'upright',
      width: 0.25,
      length: [Infinity, Infinity],
      bevel: 0.006,
      seam: 0.004,
      seed: 7,
      seamColor: 0x22_11_08,
    },
  })
  expect(lining.graph).toBe(woodGraph('boards'))
  expect(lining.wood.joints.z).toBe(1)
  expect(lining.wood.joints.w).toBe(1)
  // A quarter turn from x runs the boards along z, lying side by side across −x.
  const [alongX, alongZ, acrossX, acrossZ] = lining.wood.boardFrame.toArray()
  expect([alongX, alongZ, acrossX, acrossZ].map(value => Math.round(value))).toEqual([0, 1, -1, 0])
  // Unbroken boards keep finite lengths in the uniforms, which the shader never divides by Infinity.
  expect(lining.wood.boards).toEqual(new Vector4(0.25, 1, 1, 0.006))
})
test('a graph of its own runs any grain and mask, shared by whoever is handed it', () => {
  const graph = createWoodGraph(attributeGrain('carvedGrain'), {
    hollow: float(1),
    relief: float(0.001),
  })
  const material = new WoodMaterial({
    ...finishes[0],
    grime: 0.6,
  }, {graph})
  const other = new WoodMaterial(finishes[1], {graph})
  expect(material.colorNode).toBe(graph.color)
  expect(other.colorNode).toBe(graph.color)
  expect(material.customProgramCacheKey()).toBe(other.customProgramCacheKey())
  expect(material.wood.features.w).toBe(0.6)
  expect(graph).not.toBe(woodGraph())
})
test('the glow and the environment are borrowed and set as given', () => {
  const environment = new DataTexture
  let disposals = 0
  environment.addEventListener('dispose', () => disposals++)
  const material = new WoodMaterial(finishes[0], {
    environment,
    glow: [0.1, 0.08, 0.05],
  })
  expect(material.envMap).toBe(environment)
  expect(material.wood.glow.toArray()).toEqual([0.1, 0.08, 0.05])
  material.dispose()
  expect(disposals).toBe(0)
})
test('the environment’s seed and a mesh’s own add up as it is drawn, whole numbers, none for 0', () => {
  const drawn = (object: Mesh) => {
    drawnSeedTurn.update({object} as unknown as Parameters<typeof drawnSeedTurn.update>[0])
    return drawnSeedTurn.value
  }
  const bench = new Mesh
  const other = new Mesh
  other.userData.woodSeed = 2
  try {
    expect(drawn(bench)).toBe(0)
    expect(drawn(other)).toBeCloseTo(seedTurn(2), 9)
    setEnvironmentSeed(40_000)
    expect(drawn(bench)).toBeCloseTo(seedTurn(40_000), 9)
    expect(drawn(other)).toBeCloseTo(seedTurn(40_002), 9)
    expect(drawn(other)).not.toBeCloseTo(drawn(bench), 3)
    expect(() => setEnvironmentSeed(0.5)).toThrow(RangeError)
  } finally {
    setEnvironmentSeed(0)
  }
  expect(drawn(bench)).toBe(0)
  // Large seeds still turn by the golden ratio’s fraction, without losing it to float precision.
  expect(seedTurn(65_536) + seedTurn(1)).toBeCloseTo(seedTurn(65_537) + (seedTurn(65_536) + seedTurn(1) >= 1 ? 1 : 0), 6)
})
test('the baked grain reads its piece’s seed flat, exactly as the corners hold it, so no pixel floors into the neighboring piece', () => {
  const interpolations: Array<unknown> = []
  const seen = new Set<unknown>
  const visit = (node: unknown) => {
    if (!node || typeof node !== 'object' || seen.has(node)) {
      return
    }
    seen.add(node)
    const varying = node as {
      interpolationType?: unknown
      isVaryingNode?: boolean
    }
    if (varying.isVaryingNode) {
      interpolations.push(varying.interpolationType)
    }
    for (const value of Object.values(node)) {
      visit(value)
    }
  }
  visit(attributeGrain().piece)
  expect(interpolations).toEqual(['flat'])
})
