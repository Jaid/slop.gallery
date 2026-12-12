import type {NodePath, Scope} from '@babel/core'

import {types as t} from '@babel/core'
import {declare} from '@babel/helper-plugin-utils'
import {integer} from 'okhsl'

type Bake = typeof integer
/** What a module export or one of its members is, as far as baking goes: a function to bake calls of, or an object of more of them. */
type Shape = Bake | {readonly [name: string]: Shape}
type Binding = NonNullable<ReturnType<Scope['getBinding']>>
type BakeContext = {
  /** Every call of a bakeable function, whether its arguments are static or not. */
  calls: Map<t.Node, {
    bake: Bake
    path: NodePath<t.CallExpression>
  }>
  /** Whether a binding’s array or object can only ever be read by okhsl, so its contents are still those it was declared with. */
  readOnly: Map<Binding, boolean>
}
type BakeState = {
  context?: BakeContext
}

const api = {integer}
/** The modules’ exports, mirroring their runtime shape. */
const modules: Readonly<Record<string, Readonly<Record<string, Shape>>>> = {
  okhsl: {
    default: api,
    integer,
    okhsl: api,
  },
  'okhsl/integer': {
    default: integer,
  },
}
const dynamic = Symbol('dynamic')
const isTypeOnly = (importKind: string | null | undefined) => importKind === 'type' || importKind === 'typeof'
const isPrimitive = (value: unknown) => value === null || typeof value !== 'object' && typeof value !== 'function'
const memberOf = (shape: Shape | undefined, name: unknown) => {
  if (typeof shape === 'object' && typeof name === 'string' && Object.hasOwn(shape, name)) {
    return shape[name]
  }
}
/** Expressions that only tell TypeScript about their value, like `[1, 2, 3] as const`. */
const isTypeWrapper = (path: NodePath): path is NodePath<t.ParenthesizedExpression | t.TSAsExpression | t.TSNonNullExpression | t.TSSatisfiesExpression | t.TSTypeAssertion> => path.isParenthesizedExpression() || path.isTSAsExpression() || path.isTSSatisfiesExpression() || path.isTSNonNullExpression() || path.isTSTypeAssertion()
const unwrap = (path: NodePath): NodePath => (isTypeWrapper(path) ? unwrap(path.get('expression')) : path)
/** Babel’s evaluation skips what does not make up the value, but still runs at runtime: all but the last expression of a sequence, the operand of `void` and, under `typeof`, a class with its static blocks. */
const skipsEffects = (node: t.Node) => {
  let skips = false
  t.traverseFast(node, child => {
    skips ||= t.isSequenceExpression(child) || t.isClass(child) || t.isUnaryExpression(child, {operator: 'void'}) && !t.isLiteral(child.argument)
  })
  return skips
}
/** Arithmetic, string building and constant bindings, as far as Babel can tell, as long as the result is a primitive no one can change. */
const evaluatePrimitive = (path: NodePath): unknown => {
  // By far the most common argument.
  if (path.isNumericLiteral()) {
    return path.node.value
  }
  if (skipsEffects(path.node)) {
    return dynamic
  }
  const evaluation = path.evaluate()
  const value: unknown = evaluation.value
  return evaluation.confident && isPrimitive(value) ? value : dynamic
}
const resolveImport = (path: NodePath<t.Identifier>): Shape | undefined => {
  const binding = path.scope.getBinding(path.node.name)
  if (binding?.kind !== 'module') {
    return
  }
  const specifier = binding.path
  const declaration = specifier.parentPath
  if (!declaration.isImportDeclaration() || isTypeOnly(declaration.node.importKind)) {
    return
  }
  const source = declaration.node.source.value
  if (!Object.hasOwn(modules, source)) {
    return
  }
  const namespace = modules[source]
  if (specifier.isImportNamespaceSpecifier()) {
    return namespace
  }
  if (specifier.isImportDefaultSpecifier()) {
    return namespace.default
  }
  if (specifier.isImportSpecifier() && !isTypeOnly(specifier.node.importKind)) {
    const {imported} = specifier.node
    return memberOf(namespace, t.isIdentifier(imported) ? imported.name : imported.value)
  }
}
/** Follows a callee like `hsl.integer`, `integer`, `ns.default.integer` or `ns['integer']` back to the okhsl import it reads. */
const resolveShape = (path: NodePath): Shape | undefined => {
  const node = unwrap(path)
  if (node.isIdentifier()) {
    return resolveImport(node)
  }
  if (node.isMemberExpression()) {
    const owner = resolveShape(node.get('object'))
    if (typeof owner !== 'object') {
      return
    }
    const {computed, property} = node.node
    return memberOf(owner, computed ? evaluatePrimitive(node.get('property')) : t.isIdentifier(property) && property.name)
  }
}
/** Whether an expression is an element, value or spread of an array or object literal, which make up their contents. */
const isLiteralPart = (path: NodePath) => {
  const parent = path.parentPath
  return parent.isArrayExpression() || parent.isObjectExpression() || parent.isSpreadElement() || parent.isObjectProperty() && path.key === 'value' || isTypeWrapper(parent)
}
const isReadOnly = (binding: Binding, context: BakeContext): boolean => {
  const known = context.readOnly.get(binding)
  if (known !== undefined) {
    return known
  }
  // A binding whose contents end up in its own declaration is in its temporal dead zone there.
  context.readOnly.set(binding, false)
  const declarator = binding.path
  const readOnly = (binding.kind === 'const' || binding.kind === 'let')
    && binding.constant
    && declarator.isVariableDeclarator()
    && t.isIdentifier(declarator.node.id)
    && Boolean(declarator.node.init)
    // Other modules could change an exported array or object.
    && !declarator.parentPath.parentPath.isExportNamedDeclaration()
    && binding.referencePaths.every(reference => isReadOnlyUse(reference, context))
  context.readOnly.set(binding, readOnly)
  return readOnly
}
/** Whether a reference only hands its value to okhsl, which never changes its input: as an argument of its functions, also from within an array or object literal, or as part of another binding of which that holds. */
function isReadOnlyUse(reference: NodePath, context: BakeContext): boolean {
  let current = reference
  while (isLiteralPart(current)) {
    current = current.parentPath
  }
  const parent = current.parentPath
  if (current.listKey === 'arguments' && context.calls.has(parent.node)) {
    return true
  }
  if (current.key === 'init' && parent.isVariableDeclarator() && t.isIdentifier(parent.node.id)) {
    const binding = parent.scope.getBinding(parent.node.id.name)
    return binding?.path === parent && isReadOnly(binding, context)
  }
  return false
}
const evaluateBinding = (path: NodePath<t.Identifier>, context: BakeContext): unknown => {
  const binding = path.scope.getBinding(path.node.name)
  const {start} = path.node
  const end = binding?.path.node.end
  // Like in Babel’s own evaluation, only references after the declaration count, which rules out its temporal dead zone.
  const declaredBefore = typeof start === 'number' && typeof end === 'number' && start >= end
  if (!binding || !declaredBefore || !isReadOnly(binding, context)) {
    return dynamic
  }
  return evaluate((binding.path as NodePath<t.VariableDeclarator>).get('init') as NodePath<t.Expression>, context)
}
const evaluateElements = (paths: Array<NodePath<t.ArgumentPlaceholder | t.Expression | t.SpreadElement | null>>, context: BakeContext): Array<unknown> | typeof dynamic => {
  const values: Array<unknown> = []
  for (const path of paths) {
    if (path.node === null) {
      // A hole stays a hole.
      values.length++
      continue
    }
    if (path.isSpreadElement()) {
      const spread = evaluate(path.get('argument'), context)
      if (!Array.isArray(spread)) {
        return dynamic
      }
      values.push(...spread as Array<unknown>)
      continue
    }
    const value = evaluate(path, context)
    if (value === dynamic) {
      return dynamic
    }
    values.push(value)
  }
  return values
}
const evaluateKey = (path: NodePath<t.ObjectProperty>): unknown => {
  const {computed, key} = path.node
  if (computed) {
    return evaluatePrimitive(path.get('key'))
  }
  const name = t.isIdentifier(key) ? key.name : (t.isStringLiteral(key) || t.isNumericLiteral(key) ? key.value : dynamic)
  // A literal `__proto__` sets the prototype instead of a property.
  return name === '__proto__' ? dynamic : name
}
const evaluateObject = (path: NodePath<t.ObjectExpression>, context: BakeContext): typeof dynamic | object => {
  let object = {}
  for (const property of path.get('properties')) {
    if (property.isSpreadElement()) {
      const spread = evaluate(property.get('argument'), context)
      if (spread === dynamic) {
        return dynamic
      }
      object = {
        ...object,
        ...spread as object,
      }
      continue
    }
    // Methods, getters and setters run code of their own.
    if (!property.isObjectProperty()) {
      return dynamic
    }
    const key = evaluateKey(property)
    if (key === dynamic) {
      return dynamic
    }
    const value = evaluate(property.get('value'), context)
    if (value === dynamic) {
      return dynamic
    }
    object = {
      ...object,
      [key as PropertyKey]: value,
    }
  }
  return object
}
/** The value an expression has at runtime, built anew, or `dynamic` if it cannot be known at build time. */
function evaluate(path: NodePath, context: BakeContext): unknown {
  const node = unwrap(path)
  if (node.isArrayExpression()) {
    return evaluateElements(node.get('elements'), context)
  }
  if (node.isObjectExpression()) {
    return evaluateObject(node, context)
  }
  const value = evaluatePrimitive(node)
  if (value === dynamic && node.isIdentifier()) {
    return evaluateBinding(node, context)
  }
  return value
}
const getImportSpecifiers = (program: NodePath<t.Program>) => program.get('body').flatMap(statement => {
  if (!statement.isImportDeclaration() || isTypeOnly(statement.node.importKind) || !Object.hasOwn(modules, statement.node.source.value)) {
    return []
  }
  return statement.get('specifiers').filter(specifier => !specifier.isImportSpecifier() || !isTypeOnly(specifier.node.importKind))
})
const bakeProgram = (program: NodePath<t.Program>, context: BakeContext) => {
  // Every call is evaluated before the first is replaced, so the references telling which arrays and objects stay untouched are still all there.
  const results: Array<{
    path: NodePath<t.CallExpression>
    value: number
  }> = []
  for (const [node, {bake, path}] of context.calls) {
    // Another plugin may have replaced it since.
    if (path.node !== node) {
      continue
    }
    const args = evaluateElements(path.get('arguments'), context)
    if (args === dynamic) {
      continue
    }
    try {
      results.push({
        path,
        value: bake(...args as Parameters<Bake>),
      })
    } catch {
      // Arguments okhsl rejects make it throw at runtime just the same.
    }
  }
  if (!results.length) {
    return
  }
  const baked = new Set<t.Node>(results.map(({path}) => path.node))
  const isBaked = (reference: NodePath) => reference.findParent(parent => baked.has(parent.node)) !== null
  const unusedSpecifiers = getImportSpecifiers(program).filter(specifier => {
    const binding = program.scope.getBinding(specifier.node.local.name)
    return binding?.referenced === true && binding.referencePaths.every(isBaked)
  })
  // From the inside out, should a baked call contain another.
  for (const {path, value} of results.toReversed()) {
    path.replaceWith(t.numericLiteral(value))
  }
  for (const specifier of unusedSpecifiers) {
    const declaration = specifier.parentPath
    specifier.remove()
    if (!declaration.node.specifiers.length) {
      declaration.remove()
    }
  }
}

/** Replaces calls of okhsl’s `integer` whose arguments are known at build time with the packed sRGB value they return. */
export default declare<BakeState>(babel => {
  babel.assertVersion('^8.0.0')
  return {
    name: 'bake-okhsl',
    visitor: {
      Program: {
        enter(_path, state) {
          state.context = {
            calls: new Map,
            readOnly: new Map,
          }
        },
        exit(path, state) {
          bakeProgram(path, state.context!)
        },
      },
      CallExpression(path, state) {
        const bake = resolveShape(path.get('callee'))
        if (typeof bake === 'function') {
          state.context!.calls.set(path.node, {
            bake,
            path,
          })
        }
      },
    },
  }
})
