import type {Controls} from './KeyboardState.ts'
import type {ReactNode} from 'react'

import {useEffect, useState} from 'react'

import KeyboardState from './KeyboardState.ts'
import {KeyboardContext} from './useKeyboardControls.ts'

type KeyboardControlsProps = {
  children: ReactNode
  controls: Controls
}

export default function KeyboardControls({children, controls}: KeyboardControlsProps) {
  const [keyboard] = useState(() => new KeyboardState(controls))
  useEffect(() => keyboard.configure(controls), [controls, keyboard])
  useEffect(() => keyboard.connect(), [keyboard])
  return <KeyboardContext value={keyboard.read}>{children}</KeyboardContext>
}
