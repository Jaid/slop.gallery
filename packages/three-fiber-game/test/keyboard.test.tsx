import {afterEach, expect, test} from 'bun:test'

import {renderToStaticMarkup} from 'react-dom/server'

import KeyboardControls from '../src/KeyboardControls.tsx'
import KeyboardState from '../src/KeyboardState.ts'
import {useKeyboardControls} from '../src/main.ts'

const controls = Object.freeze({
  forward: Object.freeze(['KeyW', 'ArrowUp']),
  jump: 'Space',
  unbound: Object.freeze([]),
})
const press = (type: 'keydown' | 'keyup', code: string) => globalThis.dispatchEvent(Object.assign(new Event(type), {code}))
let disconnect: (() => void) | undefined
const connected = () => {
  const keyboard = new KeyboardState(controls)
  disconnect = keyboard.connect()
  return keyboard
}
afterEach(() => {
  disconnect?.()
  disconnect = undefined
})
test('an action is active as long as any of its keys is held', () => {
  const {read} = connected()
  expect(read()).toEqual({
    forward: false,
    jump: false,
    unbound: false,
  })
  press('keydown', 'KeyW')
  press('keydown', 'ArrowUp')
  press('keydown', 'KeyQ')
  expect(read()).toEqual({
    forward: true,
    jump: false,
    unbound: false,
  })
  press('keyup', 'ArrowUp')
  expect(read().forward).toBe(true)
  press('keyup', 'KeyW')
  expect(read().forward).toBe(false)
})
test('a snapshot keeps what it read, and a held key that repeats makes no new one', () => {
  const {read} = connected()
  const before = read()
  press('keydown', 'Space')
  const during = read()
  press('keydown', 'Space')
  expect(read()).toBe(during)
  press('keyup', 'Space')
  expect(before.jump).toBe(false)
  expect(during.jump).toBe(true)
})
test('the window losing the focus and disconnecting release every key', () => {
  const {read} = connected()
  press('keydown', 'KeyW')
  globalThis.dispatchEvent(new Event('blur'))
  expect(read().forward).toBe(false)
  press('keydown', 'KeyW')
  disconnect!()
  expect(read().forward).toBe(false)
  press('keydown', 'KeyW')
  expect(read().forward).toBe(false)
})
test('new controls apply to the keys already held', () => {
  const keyboard = connected()
  press('keydown', 'KeyQ')
  keyboard.configure({jump: 'KeyQ'})
  expect(keyboard.read()).toEqual({jump: true})
})
function Consume() {
  const read = useKeyboardControls<'jump'>()
  return <span>{String(read().jump)}</span>
}
test('the hook reads the controls around it and refuses to work without any', () => {
  expect(renderToStaticMarkup(<KeyboardControls controls={controls}><Consume /></KeyboardControls>)).toBe('<span>false</span>')
  expect(() => renderToStaticMarkup(<Consume />)).toThrow('needs a Game with controls')
})
