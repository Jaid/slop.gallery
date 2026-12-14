import type {Encoding} from './draw.ts'

import draw from './draw.ts'

export type EncodingJob = {
  id: number
  options: Encoding
  source: ImageBitmap | VideoFrame
}
export type EncodingResult = {id: number} & ({error: string} | {image: Blob})

addEventListener('message', ({data: {id, options, source}}: MessageEvent<EncodingJob>) => {
  draw(source, options).then(image => {
    globalThis.postMessage({
      id,
      image,
    } satisfies EncodingResult)
  }).catch((error: unknown) => {
    globalThis.postMessage({
      id,
      error: Error.isError(error) ? error.message : String(error),
    } satisfies EncodingResult)
  })
  // The draw is synchronous. Don’t pin a decoder frame while the WebP is being encoded.
  source.close()
})
