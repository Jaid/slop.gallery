import type {BakeDiagnostic} from 'vite-plugin-bake-core'

import {expect, test} from 'bun:test'
import {join} from 'node:path'

import fs from 'fs-extra'
import {build} from 'vite'

import bakeGeometry from '../src/main.ts'

const diagnose = async (benchmark?: boolean) => {
  const directory = await fs.mkdtemp(join(import.meta.dirname, 'benchmark-'))
  try {
    await fs.writeFile(join(directory, 'entry.ts'), "import {SphereGeometry} from 'three/webgpu'\nexport const dome = () => new SphereGeometry(1, 48, 24)")
    const diagnostics: Array<BakeDiagnostic> = []
    await build({
      configFile: false,
      root: directory,
      logLevel: 'silent',
      plugins: [bakeGeometry({
        benchmark,
        onDiagnostic: diagnostic => diagnostics.push(diagnostic),
      })],
      build: {
        write: false,
        target: 'esnext',
        rolldownOptions: {
          preserveEntrySignatures: 'strict',
          input: join(directory, 'entry.ts'),
          external: ['three/webgpu'],
        },
      },
    })
    return diagnostics
  } finally {
    await fs.rm(directory, {
      recursive: true,
      force: true,
    })
  }
}
test('only benchmarks tell how long the application takes to generate and to unpack a geometry', async () => {
  const [plain] = await diagnose()
  expect(plain).toMatchObject({status: 'baked'})
  expect(plain.generationMs).toBeUndefined()
  expect(plain.unpackingMs).toBeUndefined()
  const [measured] = await diagnose(true)
  expect(measured.bytes).toBe(plain.bytes)
  expect(measured.generationMs).toBeGreaterThan(0)
  expect(measured.unpackingMs).toBeGreaterThan(0)
})
