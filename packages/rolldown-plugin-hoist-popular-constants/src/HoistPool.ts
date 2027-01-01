import type {HoistAnswer} from './hoist.worker.ts'
import type {HoistedChunk, HoistJob} from './hoistChunk.ts'

import {availableParallelism} from 'node:os'
import {Worker} from 'node:worker_threads'

type Task = {
  job: HoistJob
  resolvers: PromiseWithResolvers<HoistedChunk>
}
type Slot = {
  task?: Task
  worker: Worker
}

/** Worker threads that transform chunks, started as chunks come in. The largest waiting chunk goes first, as the minifier behind it takes the longest for that one as well. */
export default class HoistPool {
  readonly #queue: Array<Task> = []
  readonly #slots = new Set<Slot>
  readonly #workers: number

  // A build waits for its few largest chunks, which more workers only slow down.
  constructor(workers = Math.min(availableParallelism(), 3)) {
    this.#workers = workers
  }

  /** Stops the workers, which hold on to Babel otherwise. The next chunk starts new ones. */
  async dispose() {
    const slots = [...this.#slots]
    this.#slots.clear()
    await Promise.all(slots.map(({worker}) => worker.terminate()))
  }

  async hoist(job: HoistJob) {
    const resolvers = Promise.withResolvers<HoistedChunk>()
    this.#queue.push({
      job,
      resolvers,
    })
    this.#queue.sort((a, b) => b.job.code.length - a.job.code.length)
    this.#dispatch()
    return resolvers.promise
  }

  #dispatch() {
    while (this.#queue.length) {
      const slot = this.#slots.values().find(({task}) => !task) ?? this.#start()
      if (!slot) {
        return
      }
      slot.task = this.#queue.shift()!
      // Only a busy worker keeps the process alive.
      slot.worker.ref()
      slot.worker.postMessage(slot.task.job)
    }
  }

  #start() {
    if (this.#slots.size >= this.#workers) {
      return
    }
    const worker = new Worker(new URL('hoist.worker.ts', import.meta.url))
    const slot: Slot = {worker}
    const finish = (settle: (resolvers: PromiseWithResolvers<HoistedChunk>) => void) => {
      const {task} = slot
      slot.task = undefined
      worker.unref()
      if (task) {
        settle(task.resolvers)
      }
      this.#dispatch()
    }
    worker.on('message', (answer: HoistAnswer) => finish(({reject, resolve}) => ('chunk' in answer ? resolve(answer.chunk) : reject(answer.error))))
    worker.on('error', error => {
      this.#slots.delete(slot)
      finish(({reject}) => reject(error))
    })
    this.#slots.add(slot)
    return slot
  }
}
