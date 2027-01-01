import type {HoistPopularConstantsOptions} from 'babel-plugin-hoist-popular-constants'

import {transformAsync} from '@babel/core'
import hoistPopularConstants from 'babel-plugin-hoist-popular-constants'

/** a rendered chunk with the settings to transform it, as it goes to a worker */
export type HoistJob = {
  code: string
  fileName: string
  options: HoistPopularConstantsOptions
  sourceMaps: boolean
}
/** the transformed chunk, or null if pooling would save nothing */
export type HoistedChunk = {
  code: string
  map?: string
} | null

export default async function hoistChunk({code, fileName, options, sourceMaps}: HoistJob): Promise<HoistedChunk> {
  const result = await transformAsync(code, {
    babelrc: false,
    comments: true,
    compact: true,
    configFile: false,
    filename: fileName,
    minified: true,
    parserOpts: {
      allowAwaitOutsideFunction: true,
      sourceType: 'module',
    },
    plugins: [[hoistPopularConstants, options]],
    sourceMaps,
  })
  if (!result?.code || !result.metadata.hoistPopularConstants) {
    return null
  }
  return {
    code: result.code,
    map: result.map ? JSON.stringify(result.map) : undefined,
  }
}
