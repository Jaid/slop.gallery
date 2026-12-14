import type {EncodingJob, EncodingResult} from '../../src/lib/imageEncoding/encode.worker.ts'

import {expect, test} from 'bun:test'

import offload from '../../src/lib/imageEncoding/offload.ts'

class Encoder extends EventTarget {
  static readonly workers: Array<Encoder> = []
  readonly jobs: Array<EncodingJob> = []
  terminated = false

  constructor() {
    super()
    Encoder.workers.push(this)
  }

  answer(data: EncodingResult) {
    this.dispatchEvent(new MessageEvent('message', {data}))
  }

  postMessage(job: EncodingJob, transfer: Array<Transferable>) {
    expect(transfer).toEqual([job.source])
    this.jobs.push(job)
  }

  terminate() {
    this.terminated = true
  }
}
const send = () => offload({} as ImageBitmap, {
  width: 50,
  height: 40,
  type: 'image/webp',
})
test('one encoder answers overlapping jobs out of order, isolates a bad image and recovers after a worker failure', async () => {
  const original = globalThis.Worker
  globalThis.Worker = Encoder as unknown as typeof Worker
  try {
    const first = send()
    const second = send()
    const {workers} = Encoder
    expect(workers).toHaveLength(1)
    const [worker] = workers
    const [a, b] = worker.jobs
    const image = new Blob(['second'])
    worker.answer({
      id: b.id,
      image,
    })
    worker.answer({
      id: a.id,
      error: 'Bad image',
    })
    await expect(first).rejects.toThrow('Bad image')
    expect(await second).toBe(image)
    const pending = Promise.allSettled([send(), send()])
    worker.dispatchEvent(new Event('error'))
    const results = await pending
    expect(results.map(result => result.status)).toEqual(['rejected', 'rejected'])
    expect(worker.terminated).toBe(true)
    const retry = send()
    expect(workers).toHaveLength(2)
    const replacement = workers[1]
    replacement.answer({
      id: replacement.jobs[0].id,
      image,
    })
    expect(await retry).toBe(image)
  } finally {
    for (const worker of Encoder.workers) {
      worker.dispatchEvent(new Event('messageerror'))
    }
    Encoder.workers.length = 0
    globalThis.Worker = original
  }
})
