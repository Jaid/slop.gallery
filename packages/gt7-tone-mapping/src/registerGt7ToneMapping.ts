import type {Renderer} from 'three/webgpu'

import {CustomToneMapping} from 'three/webgpu'

import gt7ToneMapping from './gt7ToneMapping.ts'

/** what to set a renderer’s `toneMapping` to for GT7 once {@link registerGt7ToneMapping} has registered it: the constant three leaves to a tone mapping of one’s own */
export const Gt7ToneMapping = CustomToneMapping

/** Teaches the renderer {@link Gt7ToneMapping}. It keeps the tone mapping it has until its `toneMapping` is set to that. */
export default function registerGt7ToneMapping({library}: Pick<Renderer, 'library'>) {
  // three types the functions of its library by plain nodes.
  library.addToneMapping(gt7ToneMapping as unknown as Parameters<typeof library.addToneMapping>[0], Gt7ToneMapping)
}
