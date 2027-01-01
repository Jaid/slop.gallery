import type {BakingPass} from '#src/lib/vite/bakingTargets.ts'
import type {ResolvedConfig} from 'vite'
import type {BakeDiagnostic} from 'vite-plugin-bake-three'

import {parentPort} from 'node:worker_threads'

import * as path from 'forward-slash-path'
import {BuildEnvironment, createIdResolver, resolveConfig} from 'vite'
import {bakeStaticTextures, bakeThreeGeometry} from 'vite-plugin-bake-three'

import bakingTargets from '#src/lib/vite/bakingTargets.ts'

/** a module to try to bake in one of the passes */
export type BakingJob = {
  /** the module’s code as the baker gets it */
  code: string
  /** relative to the repository */
  file: string
  /** whether the build bakes it */
  listed: boolean
  pass: BakingPass
}
export type BakingBatch = {
  /** whether to measure the recipes as a browser would run them, too */
  benchmark: boolean
  jobs: ReadonlyArray<BakingJob>
}
/** the recipes that bake of every job, in the order of the jobs, or what went wrong */
export type BakingAnswer = {
  error: unknown
} | {
  recipes: Array<Array<BakeDiagnostic>>
}

const root = path.resolve(import.meta.dir, '../..')
const createPasses = {
  geometry: bakeThreeGeometry,
  staticTextures: bakeStaticTextures,
}
/** Runs the baker on single modules, without a build around it. */
const bake = async ({benchmark, jobs}: BakingBatch) => {
  const config = await resolveConfig({
    configFile: false,
    logLevel: 'error',
    root,
  }, 'build', 'production')
  const environment = new BuildEnvironment('client', config)
  const resolveId = createIdResolver(config)
  const context = {
    addWatchFile() {},
    async resolve(source: string, importer: string) {
      const id = await resolveId(environment, source, importer)
      return id === undefined ? null : {id}
    },
  }
  let diagnostics: Array<BakeDiagnostic> = []
  const createPlugin = (pass: BakingPass, listed: boolean) => {
    const plugin = createPasses[pass]({
      benchmark,
      // Calls of a definition in another file bake there, unless the build doesn’t bake that file. Files the build doesn’t bake yet count as if it baked every file.
      ...listed ? {include: bakingTargets[pass]} : {},
      onDiagnostic: diagnostic => diagnostics.push(diagnostic),
    }) as unknown as {
      buildStart: (this: typeof context) => void
      configResolved: (resolved: ResolvedConfig) => void
      transform: {handler: (this: typeof context, code: string, id: string) => Promise<unknown>}
    }
    plugin.configResolved(config)
    plugin.buildStart.call(context)
    return plugin
  }
  const plugins = new Map<string, ReturnType<typeof createPlugin>>
  const recipes: Array<Array<BakeDiagnostic>> = []
  for (const {code, file, listed, pass} of jobs) {
    const plugin = plugins.getOrInsertComputed(`${pass} ${listed}`, () => createPlugin(pass, listed))
    diagnostics = []
    await plugin.transform.handler.call(context, code, path.join(root, file))
    recipes.push(diagnostics.filter(({status}) => status === 'baked'))
  }
  return recipes
}
// Three.js warns about harmless details of recipes that don’t even end up baked.
console.warn = () => {}
parentPort!.once('message', async (batch: BakingBatch) => {
  let answer: BakingAnswer
  try {
    answer = {recipes: await bake(batch)}
  } catch (error) {
    answer = {error}
  }
  parentPort!.postMessage(answer)
})
