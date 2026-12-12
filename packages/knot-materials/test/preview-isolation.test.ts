import {expect, test} from 'bun:test'
import {basename, join} from 'node:path'

import fs from 'fs-extra'

import withPreviewRenderer from '../scripts/lib/withPreviewRenderer.ts'

const {mkdtemp, rm, writeFile} = fs
test.skipIf(Bun.env.KNOT_TEST_GPU !== '1')('offline renderer handles survive edits to an imported source module', async () => {
  const folder = await mkdtemp(join(import.meta.dir, 'preview-edit-'))
  const valueFile = join(folder, 'value.ts')
  const entry = `../test/${basename(folder)}/entry.ts`
  const loadProbe = async (value: string) => withPreviewRenderer(async handle => {
    const read = () => handle.evaluate(async (renderer, relative) => {
      const url = new URL(relative, location.href)
      const probe = await import(/* @vite-ignore */ url.href) as {value: string}
      return typeof renderer.createPreview === 'function' && probe.value
    }, entry)
    expect(await read()).toBe(value)
    if (value === 'before') {
      await writeFile(valueFile, "export const value = 'after'\n")
      // Allow time for an accidental reload to invalidate the original handle.
      await Bun.sleep(2000)
      expect(await read()).toBe(value)
    }
  })
  try {
    await writeFile(valueFile, "export const value = 'before'\n")
    await writeFile(join(folder, 'entry.ts'), "export {value} from './value.ts'\n")
    await loadProbe('before')
    await loadProbe('after')
  } finally {
    await rm(folder, {
      recursive: true,
      force: true,
    })
  }
}, 90_000)
