import {describe, expect, test} from 'bun:test'

import {transformSync} from '@babel/core'
import {integer} from 'okhsl'

import bakeOkhsl from '../src/main.ts'

const compile = (source: string) => transformSync(source, {
  babelrc: false,
  configFile: false,
  parserOpts: {plugins: ['jsx', 'typescript']},
  plugins: [bakeOkhsl],
})?.code ?? ''
const pink = integer(346, 86, 67)
describe('arguments', () => {
  test('bakes positional channels with alpha, defaults and negative or fractional hues', () => {
    const code = compile(`
      import hsl from 'okhsl'
      export const paint = hsl.integer(346, 86, 67)
      export const veil = hsl.integer(346, 86, 67, 50)
      export const fallback = hsl.integer()
      export const hue = hsl.integer(213)
      export const gray = hsl.integer(undefined, 0, void 0)
      export const wrapped = hsl.integer(-14, 86, 67)
      export const fraction = hsl.integer(29.2, 100, 56.8)
    `)
    expect(code).not.toContain('okhsl')
    expect(code).toContain(`paint = ${pink}`)
    expect(code).toContain(`veil = ${integer(346, 86, 67, 50)}`)
    expect(code).toContain(`fallback = ${integer()}`)
    expect(code).toContain(`hue = ${integer(213)}`)
    expect(code).toContain(`gray = ${integer(undefined, 0)}`)
    expect(code).toContain(`wrapped = ${pink}`)
    expect(code).toContain(`fraction = ${integer(29.2, 100, 56.8)}`)
  })
  test('bakes arrays, also typed, with holes and spread', () => {
    const code = compile(`
      import hsl from 'okhsl'
      export const tuple = hsl.integer([346, 86, 67])
      export const typed = hsl.integer([346, 86, 67] as const satisfies readonly number[])
      export const veil = hsl.integer([346, 86, 67], 50)
      export const holes = hsl.integer([, 0])
      export const empty = hsl.integer([], 50)
      export const spread = hsl.integer(...[[346, ...[86, 67]]])
    `)
    expect(code).not.toContain('okhsl')
    expect(code).toContain(`tuple = ${pink}`)
    expect(code).toContain(`typed = ${pink}`)
    expect(code).toContain(`veil = ${integer([346, 86, 67], 50)}`)
    expect(code).toContain(`holes = ${integer([undefined, 0])}`)
    expect(code).toContain(`empty = ${integer([], 50)}`)
    expect(code).toContain(`spread = ${pink}`)
  })
  test('bakes objects with any kind of key and spread', () => {
    const code = compile(`
      import hsl from 'okhsl'
      export const object = hsl.integer({h: 346, s: 86, l: 67})
      export const partial = hsl.integer({l: 100}, 100)
      export const keys = hsl.integer({'h': 346, ['s']: 86, [\`l\`]: 67})
      export const spread = hsl.integer({...{h: 346, s: 0}, s: 86, ...{l: 67}, ...null})
      export const last = hsl.integer({h: 1, h: 346, s: 86, l: 67})
      export const extra = hsl.integer({h: 346, s: 86, l: 67, name: 'pink'})
    `)
    expect(code).not.toContain('okhsl')
    expect(code).toContain(`object = ${pink}`)
    expect(code).toContain(`partial = ${integer({l: 100}, 100)}`)
    expect(code).toContain(`keys = ${pink}`)
    expect(code).toContain(`spread = ${pink}`)
    expect(code).toContain(`last = ${pink}`)
    expect(code).toContain(`extra = ${pink}`)
  })
  test('bakes arithmetic and constants', () => {
    const code = compile(`
      import hsl from 'okhsl'
      const hue = 340
      let lightness = 67
      const base = [hue + 6, 86, lightness] as const
      const shade = {...{h: hue}, l: lightness - 10}
      export const sum = hsl.integer(hue + 6, Math.max(86, 20), lightness)
      export const tuple = hsl.integer(base)
      export const again = hsl.integer(base, 50)
      export const nested = hsl.integer([...base])
      export const object = hsl.integer({...shade, s: 86})
      export const alias = (() => {
        const color = base
        return hsl.integer(color)
      })()
    `)
    expect(code).not.toContain('okhsl')
    expect(code).toContain(`sum = ${pink}`)
    expect(code).toContain(`tuple = ${pink}`)
    expect(code).toContain(`again = ${integer(346, 86, 67, 50)}`)
    expect(code).toContain(`nested = ${pink}`)
    expect(code).toContain(`object = ${integer({
      h: 340,
      s: 86,
      l: 57,
    })}`)
    expect(code).toContain(`alias = (() => {\n  const color = base;\n  return ${pink};\n})()`)
  })
  test('leaves dynamic values, side effects and changeable arrays and objects for runtime', () => {
    const sources = [
      'export const turn = hue => hsl.integer(hue, 86, 67)',
      'export const tuple = hue => hsl.integer([hue, 86, 67])',
      'export const object = color => hsl.integer({...color, l: 67})',
      'export const sequence = hsl.integer((sideEffect(), 346), 86, 67)',
      'export const voided = hsl.integer(void sideEffect(), 86, 67)',
      'export const getter = hsl.integer({get h() { return 346 }, s: 86, l: 67})',
      'export const proto = hsl.integer({__proto__: {h: 346}, s: 86, l: 67})',
      'export const random = hsl.integer(Math.random() * 360, 86, 67)',
      'let hue = 346\nhue++\nexport const reassigned = hsl.integer(hue, 86, 67)',
      'const color = [346, 86, 67]\ncolor[0] = 0\nexport const mutated = hsl.integer(color)',
      'const color = [346, 86, 67]\nchange(color)\nexport const escaped = hsl.integer(color)',
      'const color = {h: 346, s: 86, l: 67}\nconst palette = {color}\nexport const contained = hsl.integer(palette.color)',
      'export const color = [346, 86, 67]\nexport const exported = hsl.integer(color)',
      'const color = [346, 86, 67]\nexport {color}\nexport const listed = hsl.integer(color)',
      'export const early = () => hsl.integer(color)\nconst color = [346, 86, 67]',
      'export const self = [hsl.integer(self)]',
    ]
    for (const source of sources) {
      const code = compile(`import hsl from 'okhsl'\n${source}`)
      expect(code).toContain('hsl.integer(')
      expect(code).toContain("import hsl from 'okhsl'")
    }
  })
  test('leaves arguments okhsl rejects to throw at runtime', () => {
    const sources = [
      'hsl.integer(Infinity, 86, 67)',
      "hsl.integer('346', 86, 67)",
      'hsl.integer(null, 86, 67)',
      'hsl.integer([346, 86, 67, 50])',
    ]
    for (const source of sources) {
      expect(compile(`import hsl from 'okhsl'\nexport const color = ${source}`)).toContain(source)
    }
  })
})
describe('imports', () => {
  test('follows every import of the root module', () => {
    const code = compile(`
      import hsl, * as namespace from 'okhsl'
      import {integer, integer as pack, okhsl, 'integer' as quoted} from 'okhsl'
      export const colors = [
        hsl.integer(346, 86, 67),
        hsl['integer'](346, 86, 67),
        integer(346, 86, 67),
        pack(346, 86, 67),
        quoted(346, 86, 67),
        okhsl.integer(346, 86, 67),
        namespace.integer(346, 86, 67),
        namespace.default.integer(346, 86, 67),
        namespace.okhsl.integer(346, 86, 67),
        (hsl as typeof okhsl)!.integer(346, 86, 67),
      ]
    `)
    expect(code).not.toContain('okhsl')
    expect(code.match(new RegExp(String(pink), 'gu'))).toHaveLength(10)
  })
  test('follows every import of the integer entry', () => {
    const code = compile(`
      import hsl from 'okhsl/integer'
      import * as namespace from 'okhsl/integer'
      import {default as pack} from 'okhsl/integer'
      export const colors = [hsl(346, 86, 67), hsl([346, 86, 67]), namespace.default({h: 346, s: 86, l: 67}), pack(346, 86, 67)]
    `)
    expect(code).not.toContain('okhsl')
    expect(code).toContain(`colors = [${pink}, ${pink}, ${pink}, ${pink}]`)
  })
  test('leaves other functions, modules and shadowed bindings alone', () => {
    const sources = [
      "import hsl from 'okhsl'\nexport const hex = hsl(346, 86, 67)",
      "import hsl from 'okhsl'\nexport const css = hsl.css(346, 86, 67)",
      "import hsl from 'okhsl'\nexport const inherited = hsl.constructor(346, 86, 67)",
      "import * as namespace from 'okhsl'\nexport const css = namespace.css(346, 86, 67)",
      "import * as namespace from 'okhsl/integer'\nexport const missing = namespace.integer(346, 86, 67)",
      "import hsl from 'okhsl/integer'\nexport const shadowed = hsl => hsl(346, 86, 67)",
      "import hsl from 'okhsl'\nexport const shadowed = hsl => hsl.integer(346, 86, 67)",
      "import hsl from 'okhsl-integer'\nexport const other = hsl(346, 86, 67)",
      "import hsl from './okhsl'\nexport const local = hsl.integer(346, 86, 67)",
      'const hsl = {integer: () => 0}\nexport const own = hsl.integer(346, 86, 67)',
      "import hsl from 'okhsl'\nexport const optional = hsl.integer?.(346, 86, 67)",
    ]
    for (const source of sources) {
      expect(compile(source)).not.toContain(String(pink))
    }
  })
  test('removes only imports that baking left unused', () => {
    const code = compile(`
      import hsl, {integer, type Channels} from 'okhsl'
      import pack from 'okhsl/integer'
      import unused from 'okhsl/integer'
      export const paint = hsl.integer(346, 86, 67)
      export const turn = (hue: number) => integer(hue, 86, 67)
      export const veil = pack(346, 86, 67, 50)
      export type Color = Channels
    `)
    expect(code).toContain("import { integer, type Channels } from 'okhsl'")
    expect(code).toContain("import unused from 'okhsl/integer'")
    expect(code).not.toContain('import hsl')
    expect(code).not.toContain('import pack')
    expect(code).toContain(`paint = ${pink}`)
    expect(code).toContain(`veil = ${integer(346, 86, 67, 50)}`)
  })
  test('leaves a module without bakeable calls untouched', () => {
    const source = "import hsl from 'okhsl';\nimport unused from 'okhsl/integer';\nexport const turn = hue => hsl.integer(hue, 86, 67);"
    expect(compile(source)).toBe(source)
  })
})
