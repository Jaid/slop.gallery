import type {WoodFinish} from '../src/main.ts'

import {expect, test} from 'bun:test'

import {float} from 'three/tsl'
import {BufferGeometry, Color, DataTexture, Float32BufferAttribute, Mesh, Vector4} from 'three/webgpu'

import makeFields from '../src/fields.ts'
import {blanks, fieldSizes, stockYears} from '../src/fieldSizes.ts'
import WoodMaterial, {adzeMarks, attributeGrain, createWoodGraph, dryingChecks, layerMarks, sawMarks, setEnvironmentSeed, timbers, withWoodGrain, WoodColor, woodGraph} from '../src/main.ts'
import {sawings} from '../src/sawing.ts'
import {drawnSeedTurn, layoutOffset, seedTurn} from '../src/seeds.ts'

const finishes = Object.values(timbers).map((timber): WoodFinish => ({
  timber,
  roughness: 0.5,
}))
/** x and z of the directions the pieces run along and lie side by side across, rounded */
const directions = ({wood: {boardFrame: {x, y, z, w}}}: WoodMaterial) => [x, y, z, w].map(value => Number(value.toFixed(3)) + 0)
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
  } satisfies WoodFinish
  material.finish = finish
  expect(material.customProgramCacheKey()).toBe(key)
  expect(material.colorNode).toBe(colorNode)
  expect(material.normalNode).toBe(normalNode)
  expect(material.finish).toBe(finish)
  expect(material.name).toBe(finish.timber.title)
  expect(material.wood.surface).toEqual(new Vector4(0.3, 0.9, 0.1, 1))
  expect(material.wood.features).toEqual(new Vector4(0, 0, finish.timber.burl, 0))
  expect(material.wood.color).toBe(timbers.burlWalnut.color)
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
  // Neither does a wire brush.
  expect(material.wood.relief.z).toBe(0)
  material.finish = {
    ...finish,
    brushed: 0.7,
  }
  expect(material.customProgramCacheKey()).toBe(key)
  expect(material.wood.relief.z).toBe(0.7)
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
  expect(material.wood.relief).toEqual(new Vector4(timbers.walnut.pores, 1, 0, 0))
  // The stock repeats after as many rings as it holds, and 6 is how far rings usually wander.
  expect(material.wood.rings.x).toBeCloseTo(timbers.walnut.rings / stockYears, 9)
  expect(material.wood.rings.y).toBeCloseTo((timbers.walnut.meander ?? 6) / 6, 9)
})
test('every kind of growth ring has a layer of the stock, and wood that isn’t laid is cut as its rays ask for', () => {
  const kinds = (['oak', 'pine', 'walnut'] as const).map(name => new WoodMaterial({
    timber: timbers[name],
    roughness: 0.5,
  }).wood)
  expect(kinds.map(({kind}) => [kind.x, kind.y])).toEqual([[0, 1], [1, 0], [2, 0]])
  expect(kinds.map(({sawing}) => sawing.toArray())).toEqual([sawings.quarter, sawings.flat, sawings.flat].map(cut => [...cut, 0]))
})
test('a wood’s color resolves its joints from its rings, and mixes others without changing itself', () => {
  const palette = {
    dark: 0x40_20_10,
    light: 0x90_60_30,
    ring: 0x30_18_0C,
  }
  const color = new WoodColor(palette)
  expect([color.dark, color.light, color.ring].map(part => part.getHex())).toEqual(Object.values(palette))
  expect(color.variation).toBe(0.1)
  expect(color.seam.r).toBeCloseTo(color.ring.r / 4, 9)
  const redder = color.with({
    ring: 0x60_10_08,
    variation: 0.2,
  })
  expect(redder.dark).toEqual(color.dark)
  expect(redder.variation).toBe(0.2)
  expect(redder.seam.r).toBeCloseTo(redder.ring.r / 4, 9)
  // A stain multiplies every color in linear light, and white leaves them alone.
  const stain = new Color(0xC0_80_40)
  const stained = redder.stained(stain)
  for (const part of ['dark', 'light', 'ring', 'seam'] as const) {
    expect(stained[part]).toEqual(redder[part].clone().multiply(stain))
  }
  expect(stained.variation).toBe(0.2)
  expect(color.stained('white')).toEqual(color)
  expect(color.light.getHex()).toBe(palette.light)
})
test('the fields come out the same every time, average what stands in for them and repeat without a seam', () => {
  const fields = makeFields()
  const again = makeFields()
  for (const name of ['stock', 'fibers', 'figure'] as const) {
    const field = fields[name]
    const [width, height, layers] = fieldSizes[name]
    expect(field.length).toBe(width * height * layers * 4)
    expect(Bun.hash(field)).toBe(Bun.hash(again[name]))
    for (const [channel, blank] of blanks[name].entries()) {
      let sum = 0
      for (let index = channel; index < field.length; index += 4) {
        sum += field[index]
      }
      expect(Math.abs(sum / (field.length / 4) - blank)).toBeLessThan(2)
    }
    // The last row and the first are as alike as any two neighbors.
    const step = (from: number, to: number) => {
      let sum = 0
      for (let index = 0; index < width * 4; index++) {
        sum += Math.abs(field[from * width * 4 + index] - field[to * width * 4 + index])
      }
      return sum / width / 4
    }
    const steps = Array.from({length: height - 1}, (_, row) => step(row, row + 1))
    expect(step(height - 1, 0)).toBeLessThanOrEqual(Math.max(...steps))
  }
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
    width: 0.2,
    length: [1, 3],
    bevel: 0.003,
    seam: 0.002,
    seed: 5,
  } as const
  const floor = new WoodMaterial(finishes[0], {boards: layout})
  const ceiling = new WoodMaterial(finishes[1], {
    boards: {
      ...layout,
      angle: Math.PI / 2,
      seed: 9,
    },
  })
  expect(ceiling.graph).toBe(floor.graph)
  expect(floor.graph).toBe(woodGraph('boards'))
  expect(floor.wood.boards).toEqual(new Vector4(0.2, 1, 3, 0.003))
  expect(floor.wood.boardFrame).toEqual(new Vector4(1, 0, 0, 1))
  // A quarter turn runs the boards along z.
  expect(directions(ceiling)).toEqual([0, 1, 1, 0])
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
      angle: -Math.PI / 4,
      walls: 'upright',
      width: 0.25,
      length: [Infinity, Infinity],
      bevel: 0.006,
      seam: 0.004,
      seed: 7,
    },
  })
  expect(lining.graph).toBe(woodGraph('boards'))
  expect(lining.wood.joints.z).toBe(1)
  expect(lining.wood.joints.w).toBe(1)
  // An eighth of a turn from x toward −z, lying side by side toward positive x and z.
  expect(directions(lining)).toEqual([0.707, -0.707, 0.707, 0.707])
  // Unbroken boards keep finite lengths in the uniforms, which the shader never divides by Infinity.
  expect(lining.wood.boards).toEqual(new Vector4(0.25, 1, 1, 0.006))
})
test('boards are sawn flat unless their layout says otherwise, on the same graph', () => {
  const layout = {
    width: 0.2,
    length: [1, 3],
    bevel: 0.003,
    seam: 0.002,
    seed: 5,
  } as const
  const flat = new WoodMaterial(finishes[0], {boards: layout})
  expect(flat.wood.sawing.toArray()).toEqual([...sawings.flat, 0])
  for (const sawn of ['rift', 'quarter'] as const) {
    const material = new WoodMaterial(finishes[0], {
      boards: {
        ...layout,
        sawn,
      },
    })
    expect(material.graph).toBe(flat.graph)
    expect(material.customProgramCacheKey()).toBe(flat.customProgramCacheKey())
    expect(material.wood.sawing.toArray()).toEqual([...sawings[sawn], 0])
  }
})
test('every pattern of parquet shares one graph, closes without gaps and rejects blocks wider than long', () => {
  const layout = {
    pattern: 'herringbone',
    width: 0.07,
    length: 0.4,
    bevel: 0.002,
    seam: 0.001,
    seed: 3,
  } as const
  const patterns = ['blocks', 'herringbone', 'chevron', 'basketweave'] as const
  const floors = patterns.map(pattern => new WoodMaterial(finishes[0], {
    parquet: {
      ...layout,
      pattern,
    },
  }))
  for (const floor of floors) {
    expect(floor.graph).toBe(woodGraph('parquet'))
    expect(floor.customProgramCacheKey()).toBe(floors[0].customProgramCacheKey())
    expect(floor.wood.sawing.toArray()).toEqual([...sawings.flat, 0])
  }
  const numbers = new Set(floors.map(floor => floor.wood.pattern.x))
  expect(numbers.size).toBe(patterns.length)
  // Only herringbone and basketweave need a block to be as long as a whole number of them is wide.
  expect(floors.map(floor => Number((floor.wood.boards.y / layout.width).toFixed(6)))).toEqual([5.714286, 6, 5.714286, 6])
  const onEnd = new WoodMaterial(finishes[0], {
    parquet: {
      ...layout,
      pattern: 'blocks',
      sawn: 'end',
      angle: Math.PI / 2,
      origin: [4, -7],
    },
  })
  expect(onEnd.graph).toBe(floors[0].graph)
  expect(onEnd.wood.pattern).toEqual(new Vector4(0, 1, 4, -7))
  // A quarter turn from x runs the pattern along z.
  expect(directions(onEnd)).toEqual([0, 1, -1, 0])
  expect(() => new WoodMaterial(finishes[0], {
    parquet: {
      ...layout,
      length: 0.05,
    },
  })).toThrow(RangeError)
})
test('joints take their usual size where a layout leaves it out, finer in parquet than between boards', () => {
  const boards = new WoodMaterial(finishes[0], {
    boards: {
      width: 0.1,
      length: [1, 3],
    },
  })
  expect(boards.wood.boards.w).toBe(0.003)
  expect(boards.wood.joints.toArray()).toEqual([0.0016, layoutOffset(0), 0, 0])
  const parquet = new WoodMaterial(finishes[0], {
    parquet: {
      pattern: 'chevron',
      width: 0.1,
      length: 0.4,
    },
  })
  expect(parquet.wood.boards.w).toBe(0.0022)
  expect(parquet.wood.joints.toArray()).toEqual([0.0008, layoutOffset(0), 0, 0])
})
test('a layout’s seed is a whole number of any size, which keeps every course countable', () => {
  expect(layoutOffset(0)).toBe(1_000_003)
  expect(layoutOffset(23)).toBe(1_000_003 + 23 * 7919)
  for (const seed of [-1, 65_536, 2 ** 31]) {
    const offset = layoutOffset(seed)
    expect(Number.isInteger(offset)).toBe(true)
    expect(offset).toBeGreaterThanOrEqual(1_000_003)
    // Whole numbers stay exact in a float below 2²⁴, with courses and streams to add.
    expect(offset).toBeLessThan(2_000_006)
  }
  expect(() => layoutOffset(0.5)).toThrow(RangeError)
})
test('woods with the same marks share a graph of their own per grain, which plain wood never pays for', () => {
  const marks = layerMarks(adzeMarks(), dryingChecks())
  const hewn = finishes.slice(0, 3).map(finish => new WoodMaterial(finish, {
    grain: 'level',
    marks,
  }))
  for (const material of hewn) {
    expect(material.graph).toBe(hewn[0].graph)
    expect(material.customProgramCacheKey()).toBe(hewn[0].customProgramCacheKey())
  }
  const plain = woodGraph('level')
  expect(hewn[0].graph).toBe(woodGraph('x', marks))
  expect(hewn[0].graph).not.toBe(plain)
  expect(woodGraph('level')).toBe(plain)
  expect(woodGraph('attribute', marks)).not.toBe(hewn[0].graph)
  // Marks are told apart by the function itself.
  expect(woodGraph('boards', sawMarks())).not.toBe(woodGraph('boards', sawMarks()))
  expect(woodGraph('boards', marks).joint).toBeDefined()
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
  const marked = new WoodMaterial(finishes[0], {
    graph,
    // @ts-expect-error TS2322 A graph already holds its marks, so these would be left out.
    marks: adzeMarks(),
  })
  expect(marked.graph).toBe(graph)
})
test('the glow and the environment are borrowed and set as given', () => {
  const environment = new DataTexture
  let disposals = 0
  environment.addEventListener('dispose', () => disposals++)
  const material = new WoodMaterial(finishes[0], {
    environment,
    environmentIntensity: 0.4,
    glow: [0.1, 0.08, 0.05],
  })
  expect(material.envMap).toBe(environment)
  expect(material.envMapIntensity).toBe(0.4)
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
test('the grain is baked by where every vertex lies in its piece, with a seed of the piece’s own', () => {
  const piece = new BufferGeometry
  piece.setAttribute('position', new Float32BufferAttribute([1, 2, 3, 4, 5, 6], 3))
  expect(withWoodGrain(piece, (x, y, z) => [y, x + z], 7)).toBe(piece)
  expect([...piece.getAttribute('woodGrain').array]).toEqual([2, 4, 7, 5, 10, 7])
  withWoodGrain(piece, x => [x, 0])
  expect([...piece.getAttribute('woodGrain').array]).toEqual([1, 0, 0, 4, 0, 0])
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
