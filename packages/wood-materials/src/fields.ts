import type {WoodField, WoodFields} from './fieldSizes.ts'

import {mulberry32} from 'math/random'

import {fieldSizes, stockLayers, stockYears} from './fieldSizes.ts'

const byte = (value: number) => Math.max(0, Math.min(255, Math.round(value * 255)))
const smoothstep = (from: number, to: number, value: number) => {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)))
  return t * t * (3 - 2 * t)
}
/** Value noise from −0.5 to 0.5 that repeats at the field’s edges, with pitches of its own along and across the fibers, which divide its sizes. */
function noise(roll: () => number, [columns, rows]: readonly [columns: number, rows: number, layers?: number], along: number, across: number) {
  const cells = columns / along
  const lattice = Float32Array.from({length: cells * (rows / across)}, () => roll() - 0.5)
  const ease = Float32Array.from({length: along}, (_, index) => smoothstep(0, along, index))
  const field = new Float32Array(columns * rows)
  for (let y = 0; y < rows; y++) {
    const row = Math.floor(y / across) * cells
    const next = (row + cells) % lattice.length
    const t = smoothstep(0, across, y % across)
    let index = y * columns
    let from = lattice[row] * (1 - t) + lattice[next] * t
    for (let cell = 1; cell <= cells; cell++) {
      const to = lattice[row + cell % cells] * (1 - t) + lattice[next + cell % cells] * t
      for (let step = 0; step < along; step++) {
        field[index++] = from + (to - from) * ease[step]
      }
      from = to
    }
  }
  return field
}
/** how the late wood of every kind of ring covers it, by the share of the year that has passed */
const lateWood: Record<typeof stockLayers[number], (age: number) => number> = {
  // Spring opens a band of wide vessels, all at once, which fades into dense summer wood.
  porous: age => smoothstep(0, 0.1, age) * smoothstep(0.62, 0.08, age) + 0.3 * smoothstep(0.35, 1, age),
  // Softwood darkens toward autumn and starts over pale, in a crisp edge.
  soft: age => smoothstep(0.3, 0.97, age) ** 1.4,
  // The others only draw a fine line where growth stopped.
  even: age => Math.max(smoothstep(0.55, 0.98, age), smoothstep(0.2, 0, age)) * 0.7 + 0.25 * age,
}
/** how strongly the fibers show in the rings of every kind */
const fiberShares: Record<typeof stockLayers[number], number> = {
  porous: 0.28,
  soft: 0.12,
  even: 0.24,
}
/** A log from its pith outward, a layer for every kind of ring: how far the late wood covers a point in red, how steeply that rises outward in green, around 0.5, and in blue the broad streaks of pigment that runs of years left. */
function makeStock(roll: () => number) {
  const size = fieldSizes.stock
  const [columns, rows] = size
  const texels = columns * rows
  const drift = noise(roll, size, 64, 32)
  const ripple = noise(roll, size, 16, 8)
  // The fibers run along the rings, so wherever a face cuts them at a slant they widen with them.
  const [thread, silk, fleece] = [noise(roll, size, 128, 1), noise(roll, size, 32, 2), noise(roll, size, 8, 1)]
  // Good years lie wide and lean ones close, in runs of a few, each darker or paler than the next.
  const widths = Array.from({length: stockYears}, (_, year) => 0.5 + roll() + 0.25 * Math.sin(year * 0.81))
  const total = widths.reduce((sum, width) => sum + width, 0)
  const broad = noise(roll, [1, rows], 1, 64)
  const fine = noise(roll, [1, rows], 1, 16)
  const streaks = broad.map((value, row) => 0.5 + value * 0.85 + fine[row] * 0.35)
  const profiles = stockLayers.map(() => new Float32Array(rows))
  let start = 0
  for (const width of widths) {
    const end = start + width / total * rows
    const density = roll() * 0.55 + 0.45
    for (let y = Math.ceil(start); y < end; y++) {
      for (const [layer, kind] of stockLayers.entries()) {
        profiles[layer][y] = density * lateWood[kind]((y - start) / (end - start))
      }
    }
    start = end
  }
  const radii = drift.map((value, index) => Math.floor(index / columns) + value * 9 + ripple[index] * 2.6 + rows)
  const grain = thread.map((value, index) => value * 0.32 + silk[index] * 0.38 + fleece[index] * 0.45 + (roll() - 0.5) * 0.25)
  const along = (profile: Float32Array, radius: number) => {
    const row = Math.floor(radius)
    return profile[row % rows] + (profile[(row + 1) % rows] - profile[row % rows]) * (radius - row)
  }
  const data = new Uint8Array(texels * stockLayers.length * 4)
  for (const [layer, kind] of stockLayers.entries()) {
    const profile = profiles[layer]
    for (let index = 0; index < texels; index++) {
      const radius = radii[index]
      const ring = along(profile, radius)
      const at = (layer * texels + index) * 4
      data[at] = byte(ring + grain[index] * (fiberShares[kind] + ring * 0.35))
      // Taken here, before any filtering, as the derivatives on the screen come in blocks of 2×2 pixels.
      data[at + 1] = byte(0.5 + (along(profile, radius + 1) - along(profile, radius - 1)) * 0.5)
      data[at + 2] = byte(along(streaks, radius) + grain[index] * 0.25)
      data[at + 3] = 255
    }
  }
  return data
}
/** The face of a board up close: its silky fibers in red, around 0.5, the open vessels between them in green, the ribbons of the medullary rays in blue and, in alpha, how steeply its fibers and vessels rise across the grain, around 0.5. */
function makeFibers(roll: () => number) {
  const size = fieldSizes.fibers
  const [columns, rows] = size
  const broad = noise(roll, size, 128, 8)
  const silk = noise(roll, size, 64, 2)
  const thread = noise(roll, size, 32, 1)
  const fleece = noise(roll, size, 8, 1)
  const crowd = noise(roll, size, 128, 32)
  const fibers = new Float32Array(columns * rows)
  const vessels = new Float32Array(columns * rows)
  const rays = new Float32Array(columns * rows)
  for (let index = 0; index < fibers.length; index++) {
    fibers[index] = broad[index] * 0.3 + silk[index] * 0.42 + thread[index] * 0.36 + fleece[index] * 0.2 + (roll() - 0.5) * 0.12
  }
  // Vessels are cut open along the fibers, as thin, tapering dashes that crowd here and there.
  for (let count = 0; count < 15_000; count++) {
    const x = Math.floor(roll() * columns)
    const y = Math.floor(roll() * rows)
    if (roll() > 0.6 + crowd[y * columns + x] * 0.9) {
      continue
    }
    const length = 4 + roll() ** 2 * 26
    const depth = 0.45 + roll() * 0.55
    const lean = (roll() - 0.5) * 0.05
    for (let step = 0; step < length; step++) {
      const across = y + roll() * 0.25 + lean * step
      const row = Math.floor(across)
      const share = across - row
      const strength = depth * (1 - (step / length * 2 - 1) ** 4)
      const column = (x + step) % columns
      for (const [line, cover] of [[row, 1 - share], [row + 1, share]] as const) {
        const index = (line + rows) % rows * columns + column
        vessels[index] = Math.max(vessels[index], strength * cover)
      }
    }
  }
  // Rays run from the pith outward, so a face toward it cuts them into pale, wavy ribbons across the fibers, all aslant the same way.
  for (let count = 0; count < 1100; count++) {
    const x = roll() * columns
    const y = Math.floor(roll() * rows)
    const reach = Math.round(5 + roll() ** 2 * 44)
    const width = 0.9 + roll() ** 2 * 3.4
    const lean = 0.1 + roll() * 0.28
    const wave = roll() * 2.4
    const turn = roll() * Math.PI * 2
    const strength = 0.45 + roll() * 0.55
    for (let step = -reach; step <= reach; step++) {
      const middle = x + lean * step + wave * Math.sin(step * 0.11 + turn)
      const half = width * Math.sqrt(1 - (step / (reach + 1)) ** 2)
      const row = (y + step + rows) % rows * columns
      for (let column = Math.ceil(middle - half - 1); column <= middle + half + 1; column++) {
        const index = row + (column + columns) % columns
        rays[index] = Math.max(rays[index], strength * Math.max(0, Math.min(1, half + 0.5 - Math.abs(column - middle))))
      }
    }
  }
  const data = new Uint8Array(columns * rows * 4)
  const height = (index: number) => fibers[index] * 0.5 - vessels[index] * 0.8
  for (let index = 0; index < fibers.length; index++) {
    data[index * 4] = byte(0.5 + fibers[index])
    data[index * 4 + 1] = byte(vessels[index])
    data[index * 4 + 2] = byte(rays[index])
    data[index * 4 + 3] = byte(0.5 + (height((index + columns) % fibers.length) - height((index - columns + fibers.length) % fibers.length)) * 0.5)
  }
  return data
}
/** What changes slowly over a surface: how far the fibers wander in red, mottled patches in green, both around 0.5, the eyes of burl in blue and, in alpha, the groups of thin, tapering scuffs that shoes and furniture leave. */
function makeFigure(roll: () => number) {
  const size = fieldSizes.figure
  const [columns, rows] = size
  const wander = noise(roll, size, 64, 64)
  const mottle = new Float32Array(columns * rows)
  for (let pitch = 64; pitch >= 1; pitch /= 2) {
    const octave = noise(roll, size, pitch, pitch)
    const strength = 0.7 * (pitch / 64) ** 0.5
    for (const [index, element] of octave.entries()) {
      mottle[index] += element * strength
    }
  }
  // Burl’s eyes sit in clusters, each rising evenly to its middle, which the rings close round like the lines of a map.
  const eyes = new Float32Array(columns * rows)
  const crowd = noise(roll, size, 128, 128)
  for (let count = 0; count < 900; count++) {
    const x = roll() * columns
    const y = roll() * rows
    if (roll() > 0.6 + crowd[Math.floor(y) * columns + Math.floor(x)] * 1.2) {
      continue
    }
    const radius = 7 + roll() ** 2 * 26
    const strength = 0.35 + radius / 33 * 0.65
    const reach = Math.ceil(radius)
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        const [column, row] = [Math.floor(x) + dx, Math.floor(y) + dy]
        const index = (row + rows) % rows * columns + (column + columns) % columns
        const distance = Math.hypot(column - x, row - y) / radius
        eyes[index] = Math.max(eyes[index], strength * Math.max(0, 1 - distance) ** 1.3)
      }
    }
  }
  const data = new Uint8Array(columns * rows * 4)
  for (let index = 0; index < columns * rows; index++) {
    data[index * 4] = byte(0.5 + wander[index])
    data[index * 4 + 1] = byte(0.5 + mottle[index])
    data[index * 4 + 2] = byte(eyes[index])
  }
  for (let count = 0; count < 90; count++) {
    const x = roll() * columns
    const y = roll() * rows
    const angle = roll() * Math.PI * 2
    const length = 4 + roll() ** 3 * 66
    const bow = (roll() - 0.5) * length * 0.18
    const strokes = 1 + Math.floor(roll() ** 2 * 7)
    for (let stroke = 0; stroke < strokes; stroke++) {
      const pressure = 0.2 + 0.8 * roll()
      const offset = stroke * (0.3 + roll() * 1.8)
      const reach = length * (1 - 0.6 * roll())
      const turned = angle + (roll() - 0.5) * 0.095
      const [cos, sin] = [Math.cos(turned), Math.sin(turned)]
      for (let t = -1; t < 1; t += 0.5 / reach) {
        const beside = bow * t * t + offset
        const [u, v] = [x + t * reach * cos - beside * sin, y + t * reach * sin + beside * cos]
        for (let row = Math.floor(v); row <= v + 1; row++) {
          for (let column = Math.floor(u); column <= u + 1; column++) {
            const index = ((row + rows) % rows * columns + (column + columns) % columns) * 4 + 3
            data[index] = Math.max(data[index], byte((1 - Math.abs(u - column)) * (1 - Math.abs(v - row)) * pressure * (1 - t * t)))
          }
        }
      }
    }
  }
  return data
}
const makers: Record<WoodField, (roll: () => number) => Uint8Array<ArrayBuffer>> = {
  stock: makeStock,
  fibers: makeFibers,
  figure: makeFigure,
}
const seeds: Record<WoodField, number> = {
  stock: 1109,
  fibers: 2203,
  figure: 767,
}
/** Makes every field. */
export default function makeFields(): WoodFields {
  return {
    stock: make('stock'),
    fibers: make('fibers'),
    figure: make('figure'),
  }
}
/** Makes a field, which repeats at its edges, the same one every time. */
function make(name: WoodField) {
  const state = mulberry32.create(seeds[name])
  return makers[name](() => mulberry32.sample(state))
}
