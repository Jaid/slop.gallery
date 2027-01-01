import {describe, expect, test} from 'bun:test'

import rolldownPluginHoistPopularConstants from '../src/main.ts'

type RolldownPluginHoistPopularConstantsOptions = Parameters<typeof rolldownPluginHoistPopularConstants>[0]
const render = async (source: string, options: RolldownPluginHoistPopularConstantsOptions = {}) => {
  const plugin = rolldownPluginHoistPopularConstants(options)
  if (typeof plugin.renderChunk !== 'object') {
    throw new TypeError('Expected a renderChunk hook.')
  }
  const chunk = {
    fileName: 'chunk.js',
  } as never
  const outputOptions = {
    format: 'es',
    sourcemap: false,
  } as never
  const result = await plugin.renderChunk.handler.call({} as never, source, chunk, outputOptions, {} as never)
  if (!result) {
    return source
  }
  if (typeof result === 'string') {
    return result
  }
  if ('code' in result) {
    return String(result.code)
  }
  return result.toString()
}
describe('Rolldown adapter', () => {
  test('defaults to allowing byte-neutral pools for the following minifier', async () => {
    const source = 'sink("1234567","1234567")'
    expect(await render(source)).toStartWith('var _="1234567";')
    expect(await render(source, {minimumSavingsBytes: 1})).toBe(source)
  })
  test('enables stable built-in pooling by default', async () => {
    const source = 'sink(Math.PI,Math.PI,Math.PI)'
    const code = await render(source)
    expect(code).toStartWith('var _=Math.PI;')
    expect(code.match(/Math\.PI/gu)).toHaveLength(1)
    expect(await render(source, {stableBuiltins: false})).toBe(source)
  })
  test('joins strings by default unless stable built-ins are disabled', async () => {
    const values = ['marcus', 'jack', 'thomas', 'linda', 'paula', 'bernd', 'friedrich', 'sandra']
    const source = `sink(${values.flatMap(value => Array.from({length: 3}, () => JSON.stringify(value))).join(',')})`
    expect(await render(source)).toContain('.split(" ")')
    expect(await render(source, {stableBuiltins: false})).not.toContain('.split(')
  })
  test('estimates savings against minified output by default', async () => {
    const source = 'sink(true,true,true,true)'
    expect(await render(source)).toBe(source)
    expect(await render(source, {estimateMinifiedSize: false})).toStartWith('var _=true;')
  })
  test('transforms more chunks at once than it has workers and rejects only the broken one', async () => {
    const plugin = rolldownPluginHoistPopularConstants()
    if (typeof plugin.renderChunk !== 'object') {
      throw new TypeError('Expected a renderChunk hook.')
    }
    const {handler} = plugin.renderChunk
    const sources = Array.from({length: 12}, (_, index) => `sink(${Array.from({length: 3}, () => `"repeated constant ${index}"`).join(',')})`)
    sources[5] = 'sink('
    const results = await Promise.allSettled(sources.map(async (source, index) => handler.call({} as never, source, {fileName: `${index}.js`} as never, {format: 'es'} as never, {} as never)))
    for (const [index, result] of results.entries()) {
      if (index === 5) {
        expect(result.status).toBe('rejected')
        continue
      }
      expect(result).toMatchObject({
        status: 'fulfilled',
        value: {code: `var _="repeated constant ${index}";sink(_,_,_);`},
      })
    }
  })
})
