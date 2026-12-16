import type {CueId} from './choice.ts'

import {synthesize} from './presets.ts'

export type Request = {
  id: CueId
  length: number
}
export type Score = ReturnType<typeof synthesize>

globalThis.addEventListener('message', ({data: {id, length}}: MessageEvent<Request>) => {
  const score = synthesize(id, length)
  globalThis.postMessage(score, {transfer: [score.left.buffer, score.right.buffer, score.bed.buffer]})
})
