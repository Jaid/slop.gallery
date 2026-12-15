import optis from 'optis'
import readPermalink from 'read-permalink'

/** what makes the X-rays of works, see `?xray_engine` */
export const xrayEngineIds = ['local', 'ai'] as const
export type XrayEngineId = typeof xrayEngineIds[number]

const xrayEngineSchema = optis({
  defaults: {
    xray_engine: 'local',
  },
  normalizations: {
    xray_engine(value: unknown): XrayEngineId {
      return xrayEngineIds.find(id => id === value) ?? 'local'
    },
  },
})

/** Read the `?xray_engine` that makes what the curator’s eye and the placement preview see through a work: `local`, the default and anything else, draws the work’s wireframe in a worker, `ai` has the page’s AI paint an X-ray of the work instead, through the Slop Gallery service’s `paint` or OpenRouter’s image model. */
export function readXrayEngine(input: URL | string = typeof location === 'undefined' ? '' : location.href): XrayEngineId {
  return readPermalink(input, {schema: xrayEngineSchema}).xray_engine
}
