import type {BakingPass} from '#src/lib/vite/bakingTargets.ts'
import type {BakingAnswer, BakingBatch, BakingJob} from './baking.worker.ts'
import type {BakingCost, BakingLimits, BakingMeasurement, BakingProblems, UselessTarget} from './bakingProblems.ts'
import type {InlineConfig, Plugin, PluginOption, Rolldown} from 'vite'

import {availableParallelism} from 'node:os'
import {Worker} from 'node:worker_threads'

import {limitAsync} from 'es-toolkit/promise'
import * as path from 'forward-slash-path'
import {build, mergeConfig} from 'vite'

import bakingTargets from '#src/lib/vite/bakingTargets.ts'

import viteConfig from '../../vite.config.ts'
import {costOf, downloadMs, expandTargets, findProblems, sum} from './bakingProblems.ts'

const root = path.resolve(import.meta.dir, '../..')
const passes = Object.keys(bakingTargets) as Array<BakingPass>
/** how often to measure a file, each time in a worker that never ran it before, like a page that just loaded */
const rounds = 5
/** Builds the game without writing it and resolves with the code of every module that ends up in it, as the baker gets it, by its file relative to the repository. */
const collectModules = async () => {
  const config = await viteConfig({
    command: 'build',
    mode: 'production',
  })
  const sources = new Map<string, string>
  const collector: Plugin = {
    name: 'collect-modules',
    enforce: 'pre',
    transform: {
      filter: {
        id: {
          include: /\.[cm]?[jt]sx?$/u,
          exclude: [/[/\\]node_modules[/\\]/u, /\0/u],
        },
      },
      handler(code, id) {
        sources.set(path.normalize(id), code)
      },
    },
  }
  const nameOf = (plugin: PluginOption) => (plugin && 'name' in plugin ? plugin.name : undefined)
  const plugins = config.plugins!.flat() as Array<PluginOption>
  const baker = plugins.findIndex(plugin => nameOf(plugin) === 'bake-three-geometry')
  if (baker === -1) {
    throw new Error('vite.config.ts no longer bakes geometry.')
  }
  // Right before the baker, as the plugins ahead of it make more bakeable, like the colors they turn into numbers.
  const observed = plugins.toSpliced(baker, 0, collector)
  const overrides: InlineConfig = {
    configFile: false,
    logLevel: 'warn',
    root,
    build: {
      minify: false,
      write: false,
      rolldownOptions: {output: {minify: false}},
    },
  }
  const {output} = await build(mergeConfig({
    ...config,
    plugins: observed.filter(plugin => nameOf(plugin) !== 'hoist-popular-constants'),
  }, overrides)) as Rolldown.RolldownOutput
  const modules = new Map<string, string>
  for (const chunk of output) {
    if (chunk.type !== 'chunk') {
      continue
    }
    for (const [id, {renderedLength}] of Object.entries(chunk.modules)) {
      const file = path.normalize(id)
      const code = sources.get(file)
      // Code that only generates what the build already bakes isn’t in it anymore, so it can’t count as missing.
      if (renderedLength && code !== undefined) {
        modules.set(path.relative(root, file), code)
      }
    }
  }
  return modules
}
/** Resolves with the recipes that bake of every job in the batch, which runs in a worker of its own. */
const runBatch = async (batch: BakingBatch) => {
  const worker = new Worker(new URL('baking.worker.ts', import.meta.url))
  try {
    const answer = await new Promise<BakingAnswer>((resolve, reject) => {
      worker.once('message', resolve)
      worker.once('error', reject)
      worker.postMessage(batch)
    })
    if ('error' in answer) {
      throw answer.error
    }
    return answer.recipes
  } finally {
    await worker.terminate()
  }
}
const measure = async (job: BakingJob, limits: BakingLimits, run: typeof runBatch): Promise<BakingCost> => {
  const measured = await Promise.all(Array.from({length: rounds}, async () => {
    const [recipes] = await run({
      benchmark: true,
      jobs: [job],
    })
    return recipes
  }))
  // Whatever else the machine does only ever adds time, so the fastest round of every recipe counts.
  return costOf(measured[0].map((recipe, index) => ({
    ...recipe,
    generationMs: Math.min(...measured.map(recipes => recipes[index].generationMs!)),
    unpackingMs: Math.min(...measured.map(recipes => recipes[index].unpackingMs!)),
  })), limits)
}

/** Compares what the production build bakes with what it could bake, given the time both ways take in a browser. */
export default async function analyzeBaking(limits: BakingLimits, workers = Math.max(1, Math.floor(availableParallelism() / 2))): Promise<BakingProblems> {
  console.error('Building the game to see which modules it has')
  const modules = await collectModules()
  const files = modules.keys().toArray()
  const unmatched: Array<UselessTarget> = []
  const jobs: Array<BakingJob> = []
  for (const pass of passes) {
    const targets = expandTargets(bakingTargets[pass], files)
    for (const [pattern, matches] of targets) {
      if (!matches.length) {
        unmatched.push({
          file: pattern,
          pass,
          reason: 'not in the build',
        })
      }
    }
    const listed = new Set(targets.values().toArray().flat())
    for (const [file, code] of modules) {
      jobs.push({
        code,
        file,
        listed: listed.has(file),
        pass,
      })
    }
  }
  console.error(`Trying to bake ${files.length} modules`)
  // The longest modules mostly take the longest, so every worker gets its share of them.
  const batches = Map.groupBy(jobs.toSorted((a, b) => b.code.length - a.code.length).entries(), ([index]) => index % workers).values().map(entries => entries.map(([, job]) => job)).toArray()
  const measurements: Array<BakingMeasurement> = []
  const candidates: Array<BakingJob> = []
  await Promise.all(batches.map(async batch => {
    const baked = await runBatch({
      benchmark: false,
      jobs: batch,
    })
    for (const [index, job] of batch.entries()) {
      const recipes = baked[index]
      if (!recipes.length) {
        measurements.push(job)
      } else if (job.listed || sum(recipes.map(recipe => recipe.evaluationMs! - downloadMs(recipe, limits))) >= limits.tolerance) {
        // The sandbox takes longer than a browser, so what doesn’t pay off by its time never does.
        candidates.push(job)
      }
    }
  }))
  console.error(`Measuring ${candidates.length} files`)
  const run = limitAsync(runBatch, Math.min(workers, 4))
  measurements.push(...await Promise.all(candidates.map(async job => ({
    ...job,
    cost: await measure(job, limits, run),
  }))))
  const {missing, useless} = findProblems(measurements, limits.tolerance)
  return {
    missing,
    useless: [...unmatched, ...useless].toSorted((a, b) => a.file.localeCompare(b.file)),
  }
}
