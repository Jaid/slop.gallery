import {expect, test} from 'bun:test'

import {ACESFilmicToneMapping, StandardNodeLibrary} from 'three/webgpu'

import registerGt7ToneMapping, {Gt7ToneMapping, gt7ToneMapping} from '../src/main.ts'

test('registering adds GT7 to what the renderer knows and leaves the tone mapping it has alone', () => {
  const renderer = {
    library: new StandardNodeLibrary,
    toneMapping: ACESFilmicToneMapping,
  }
  const aces = renderer.library.getToneMappingFunction(ACESFilmicToneMapping)
  registerGt7ToneMapping(renderer)
  expect(renderer.library.getToneMappingFunction(Gt7ToneMapping) as unknown).toBe(gt7ToneMapping)
  expect(renderer.library.getToneMappingFunction(ACESFilmicToneMapping)).toBe(aces)
  expect(renderer.toneMapping).toBe(ACESFilmicToneMapping)
})
