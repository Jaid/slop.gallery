import type {BakingPass} from '#src/lib/vite/bakingTargets.ts'
import type {BakeDiagnostic} from 'vite-plugin-bake-three'

import {braceExpand, Minimatch} from 'minimatch'

export type BakingLimits = {
  /** the megabits per second a browser downloads snapshots with */
  bandwidth: number
  /** the milliseconds until the download of a snapshot starts */
  latency: number
  /** the milliseconds baking has to win or lose by to matter */
  tolerance: number
}
/** what the geometry or textures of a file take in a browser */
export type BakingCost = {
  /** the size of the snapshots */
  bytes: number
  /** milliseconds to generate them without baking */
  generationMs: number
  /** milliseconds to download and unpack their snapshots instead */
  loadingMs: number
}
export type BakingTarget = {
  /** relative to the repository, or the glob that matches no module of the build */
  file: string
  pass: BakingPass
}
export type BakingMeasurement = BakingTarget & {
  /** missing if nothing in the file bakes */
  cost?: BakingCost
  /** whether the build bakes the file */
  listed: boolean
}
export type UselessTarget = BakingTarget & {
  /** missing if there is nothing to bake */
  cost?: BakingCost
  reason: 'nothing bakes' | 'not in the build' | 'slower'
}
export type MissingTarget = BakingTarget & {
  cost: BakingCost
}
export type BakingProblems = {
  /** files the build should bake but doesn’t, the ones that save the most first */
  missing: Array<MissingTarget>
  /** targets of the build that baking doesn’t speed up */
  useless: Array<UselessTarget>
}

export const sum = (values: ReadonlyArray<number>) => values.reduce((total, value) => total + value, 0)
/** the milliseconds a browser takes to download the snapshot of a recipe */
export const downloadMs = ({bytes}: BakeDiagnostic, {bandwidth, latency}: BakingLimits) => latency + bytes! * 8 / (bandwidth * 1000)
const savedMs = ({generationMs, loadingMs}: BakingCost) => generationMs - loadingMs

/** the globs of a pass by the alternatives in their braces, each with the files it matches */
export const expandTargets = (globs: ReadonlyArray<string>, files: ReadonlyArray<string>) => new Map(globs.flatMap(glob => braceExpand(glob)).map(pattern => {
  const matcher = new Minimatch(pattern, {dot: true})
  return [pattern, files.filter(file => matcher.match(file))] as const
}))

/** what the recipes of a file take in a browser, which waits for the snapshots of a chunk one after another */
export const costOf = (recipes: ReadonlyArray<BakeDiagnostic>, limits: BakingLimits): BakingCost => ({
  bytes: sum(recipes.map(({bytes}) => bytes!)),
  generationMs: sum(recipes.map(({generationMs}) => generationMs!)),
  loadingMs: sum(recipes.map(recipe => downloadMs(recipe, limits) + recipe.unpackingMs!)),
})

/** the listed files that bake nothing or load slower for it and the others that would load sooner */
export const findProblems = (measurements: ReadonlyArray<BakingMeasurement>, tolerance: number): BakingProblems => {
  const missing: Array<MissingTarget> = []
  const useless: Array<UselessTarget> = []
  for (const {cost, file, listed, pass} of measurements) {
    if (listed && !cost) {
      useless.push({
        file,
        pass,
        reason: 'nothing bakes',
      })
    } else if (listed && cost && savedMs(cost) <= -tolerance) {
      useless.push({
        file,
        pass,
        reason: 'slower',
        cost,
      })
    } else if (!listed && cost && savedMs(cost) >= tolerance) {
      missing.push({
        file,
        pass,
        cost,
      })
    }
  }
  return {
    missing: missing.toSorted((a, b) => savedMs(b.cost) - savedMs(a.cost)),
    useless,
  }
}

const describeCost = ({bytes, generationMs, loadingMs}: BakingCost) => `${Math.round(generationMs)} ms to generate, ${Math.round(loadingMs)} ms to load (${Math.ceil(bytes / 1000)} kb)`
const list = (title: string, lines: ReadonlyArray<string>) => [`## ${title}`, '', ...lines.length ? lines : ['none'], ''].join('\n')

/** both kinds of problems as markdown lists */
export const problemLists = ({missing, useless}: BakingProblems) => [
  list('Included without bake potential', useless.map(({cost, file, pass, reason}) => `- ${file} (${pass}): ${cost ? describeCost(cost) : reason}`)),
  list('Missing', missing.map(({cost, file, pass}) => `- ${file} (${pass}): ${describeCost(cost)}`)),
].join('\n')
