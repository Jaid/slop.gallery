import type {BakingCost, BakingMeasurement} from '../../scripts/lib/bakingProblems.ts'

import {expect, test} from 'bun:test'

import {costOf, expandTargets, findProblems, problemLists} from '../../scripts/lib/bakingProblems.ts'

const cost = (generationMs: number, loadingMs: number): BakingCost => ({
  bytes: 1500,
  generationMs,
  loadingMs,
})
const measurement = (file: string, listed: boolean, measured?: BakingCost): BakingMeasurement => ({
  file,
  listed,
  pass: 'geometry',
  cost: measured,
})
test('every alternative in the braces of a glob is a target of its own, with or without files', () => {
  const targets = expandTargets(['src/{a,gone}/Mesh.ts', 'src/lib/**'], ['src/a/Mesh.ts', 'src/b/Mesh.ts', 'src/lib/deep/dome.ts'])
  expect(Object.fromEntries(targets)).toEqual({
    'src/a/Mesh.ts': ['src/a/Mesh.ts'],
    'src/gone/Mesh.ts': [],
    'src/lib/**': ['src/lib/deep/dome.ts'],
  })
})
test('loading a file waits for the latency, download and unpacking of each of its snapshots', () => {
  const recipe = {
    bytes: 125_000,
    evaluationMs: 900,
    expression: 'build()',
    file: 'src/a.ts',
    generationMs: 40,
    line: 1,
    scope: 'build',
    status: 'baked',
    unpackingMs: 5,
  } as const
  expect(costOf([recipe, recipe], {
    bandwidth: 100,
    latency: 20,
    tolerance: 10,
  })).toEqual({
    bytes: 250_000,
    generationMs: 80,
    loadingMs: 70,
  })
})
test('listed files are useless if nothing bakes or baking loses time, others are missing if it saves time, and close calls are neither', () => {
  const {missing, useless} = findProblems([
    measurement('fine.ts', true, cost(500, 80)),
    measurement('close.ts', true, cost(20, 29)),
    measurement('slower.ts', true, cost(20, 30)),
    measurement('broken.ts', true),
    measurement('nothing.ts', false),
    measurement('cheap.ts', false, cost(20, 30)),
    measurement('almost.ts', false, cost(39, 30)),
    measurement('good.ts', false, cost(40, 30)),
    measurement('better.ts', false, cost(900, 90)),
  ], 10)
  expect(useless.map(({file, reason}) => [file, reason])).toEqual([['slower.ts', 'slower'], ['broken.ts', 'nothing bakes']])
  expect(missing.map(({file}) => file)).toEqual(['better.ts', 'good.ts'])
})
test('both kinds of problems are listed, also when there are none', () => {
  const problems = findProblems([measurement('slower.ts', true, cost(20, 30)), measurement('broken.ts', true)], 10)
  expect(problemLists(problems)).toBe([
    '## Included without bake potential',
    '',
    '- slower.ts (geometry): 20 ms to generate, 30 ms to load (2 kb)',
    '- broken.ts (geometry): nothing bakes',
    '',
    '## Missing',
    '',
    'none',
    '',
  ].join('\n'))
})
