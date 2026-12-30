import type {Plugin} from 'vite'

import {RolldownMagicString} from 'rolldown'

/**
 * Drei ships the controls and loaders in one module. Assignments like `useGLTF.preload = …` keep the hook, its loaders and even the Meshopt decoder’s WebAssembly alive when we import only the controls.
 * Initialize each hook and its methods together so Rolldown can drop both or keep both, without setting `propertyWriteSideEffects: false` for the whole game.
 */
export default function dreiLoadersPlugin(): Plugin {
  return {
    name: 'drei-loaders',
    apply: 'build',
    transform: {
      filter: {id: /[/\\]@react-three[/\\]drei[/\\]webgpu[/\\]index\.mjs$/u},
      handler(code) {
        const source = new RolldownMagicString(code)
        const {body} = this.parse(code)
        const hooks = new Map<string, {
          end: number
          methods: Array<string>
          start: number
        }>
        for (const statement of body) {
          if (statement.type === 'FunctionDeclaration' && statement.id && /^use[A-Z]/u.test(statement.id.name)) {
            hooks.set(statement.id.name, {
              start: statement.start,
              end: statement.end,
              methods: [],
            })
          }
          // Only the loaders share this singleton. Installing it on globalThis is itself a side effect.
          if (statement.type === 'VariableDeclaration') {
            for (const {id, init} of statement.declarations) {
              if (!(id.type === 'Identifier' && id.name === 'KTX2LoaderService' && init)) {
                continue
              }
              source.appendRight(init.start, '/* @__PURE__ */ (() => (')
              source.appendLeft(init.end, '))()')
            }
          }
          if (statement.type !== 'ExpressionStatement' || statement.expression.type !== 'AssignmentExpression') {
            continue
          }
          // Move only arrow definitions. Some, like useEnvironment.preload, close over defaults declared after the hook.
          const {left, operator, right} = statement.expression
          if (operator !== '=' || left.type !== 'MemberExpression' || left.object.type !== 'Identifier' || left.computed || right.type !== 'ArrowFunctionExpression') {
            continue
          }
          const hook = hooks.get(left.object.name)
          if (!hook) {
            continue
          }
          hook.methods.push(code.slice(statement.start, statement.end))
          source.remove(statement.start, statement.end)
        }
        for (const [name, {start, end, methods}] of hooks) {
          if (!methods.length) {
            continue
          }
          source.appendRight(start, `const ${name} = /* @__PURE__ */ (() => {`)
          source.appendLeft(end, `\n${methods.join('\n')}\nreturn ${name}\n})();`)
        }
        return {code: source}
      },
    },
  }
}
