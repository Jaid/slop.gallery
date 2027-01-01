import type {HoistPopularConstantsOptions} from 'babel-plugin-hoist-popular-constants'
import type {Plugin} from 'rolldown'

import HoistPool from './HoistPool.ts'

export type RolldownPluginHoistPopularConstantsOptions = HoistPopularConstantsOptions

/** Pools profitable primitive constants after chunk rendering, before final minification. */
export default function rolldownPluginHoistPopularConstants(options: RolldownPluginHoistPopularConstantsOptions = {}): Plugin {
  const stableBuiltins = options.stableBuiltins ?? true
  const babelOptions: HoistPopularConstantsOptions = {
    ...options,
    estimateMinifiedSize: options.estimateMinifiedSize ?? true,
    join: stableBuiltins && (options.join ?? true),
    minimumSavingsBytes: options.minimumSavingsBytes ?? 0,
    stableBuiltins,
  }
  const pool = new HoistPool
  return {
    name: 'hoist-popular-constants',
    renderChunk: {
      async handler(code, chunk, outputOptions) {
        if (outputOptions.format !== 'es') {
          return null
        }
        return pool.hoist({
          code,
          fileName: chunk.fileName,
          options: babelOptions,
          sourceMaps: Boolean(outputOptions.sourcemap),
        })
      },
    },
    async generateBundle() {
      await pool.dispose()
    },
  }
}
