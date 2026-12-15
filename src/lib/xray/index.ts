import type {XrayEngine} from './base/XrayEngine.ts'
import type {XrayEngineId} from './xrayEngineParameter.ts'

import {AiXrayEngine} from './AiXrayEngine.ts'
import {LocalXrayEngine} from './LocalXrayEngine.ts'
import {readXrayEngine} from './xrayEngineParameter.ts'

const engines = {
  local: LocalXrayEngine,
  ai: AiXrayEngine,
} satisfies Record<XrayEngineId, new () => XrayEngine>

/** A new engine of the id, see `?xray_engine`. */
export function createXrayEngine(id: XrayEngineId): XrayEngine {
  const Engine = engines[id]
  return new Engine
}

/** the engine making the X-rays of works on this page, as `?xray_engine` picks it, read once at startup */
export const xrayEngine = createXrayEngine(readXrayEngine())

export {AiXrayEngine} from './AiXrayEngine.ts'
export type {XrayedWork, XrayEngine, XrayLook, XrayPainter, XrayRequest} from './base/XrayEngine.ts'
export {LocalXrayEngine} from './LocalXrayEngine.ts'
export {readXrayEngine, xrayEngineIds} from './xrayEngineParameter.ts'
export type {XrayEngineId} from './xrayEngineParameter.ts'
