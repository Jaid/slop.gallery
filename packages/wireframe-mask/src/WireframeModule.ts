import type {WireframeOptions} from './parameters.ts'

import {encodeOptions, wireframeParameters} from './parameters.ts'

/** a picture’s unpremultiplied RGBA, row by row from the top, like `ImageData` holds it */
export type Pixels = {
  data: Uint8Array | Uint8ClampedArray
  height: number
  width: number
}

/** a wireframe, a byte per pixel of its picture, row by row from the top: 0 for nothing, 255 for full light */
export type WireframeMask = {
  data: Uint8Array
  height: number
  width: number
}

type Exports = {
  alloc: (size: number) => number
  memory: WebAssembly.Memory
  option_count: () => number
  release: (pointer: number, size: number) => void
  run: (rgba: number, width: number, height: number, options: number, count: number, out: number) => number
}

/** where the WebAssembly module lies, beside this file, which bundlers like Vite emit as an asset of its own */
export const wireframeWasm = new URL('wireframe_mask.wasm', import.meta.url)

/** The WebAssembly module (`crate`) that draws wireframes, on the thread it is loaded on: a picture 1024 pixels square takes about 100–150 ms, so pages draw them in a `WireframePool`’s workers. */
export default class WireframeModule {
  /** Compiles and instantiates the module, from {@link wireframeWasm} by default. */
  static async load(source: BufferSource | PromiseLike<Response> | Response | URL = wireframeWasm) {
    let compiled: WebAssembly.Module
    if (source instanceof URL) {
      compiled = await WebAssembly.compileStreaming(fetch(source))
    } else if (source instanceof Response || 'then' in source) {
      compiled = await WebAssembly.compileStreaming(source)
    } else {
      compiled = await WebAssembly.compile(source)
    }
    const instance = await WebAssembly.instantiate(compiled)
    const wasm = instance.exports as unknown as Exports
    // A module built from another version of the crate would read the options wrong.
    if (wasm.option_count() !== wireframeParameters.length) {
      throw new Error(`The wireframe module reads ${wasm.option_count()} options, not the ${wireframeParameters.length} this version passes.`)
    }
    return new WireframeModule(wasm)
  }

  private constructor(private readonly wasm: Exports) {}

  /** The wireframe of the picture, as large as the picture. */
  draw({data, height, width}: Pixels, options?: WireframeOptions): WireframeMask {
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
      throw new RangeError(`A picture can’t be ${width} × ${height} pixels.`)
    }
    const encoded = encodeOptions(options)
    const {alloc, memory, release, run} = this.wasm
    const sizes = {
      rgba: width * height * 4,
      options: encoded.byteLength,
      mask: width * height,
    }
    if (data.byteLength !== sizes.rgba) {
      throw new RangeError(`A ${width} × ${height} picture has ${sizes.rgba} bytes of RGBA, not ${data.byteLength}.`)
    }
    const rgba = alloc(sizes.rgba)
    const optionPointer = alloc(sizes.options)
    const mask = alloc(sizes.mask)
    try {
      if (!rgba || !optionPointer || !mask) {
        throw new RangeError(`The wireframe module has no room for a ${width} × ${height} picture.`)
      }
      // Views only after the last allocation, which may have grown the memory and detached earlier ones.
      const pictureView = new Uint8Array(memory.buffer, rgba, sizes.rgba)
      pictureView.set(data)
      const optionView = new Float32Array(memory.buffer, optionPointer, encoded.length)
      optionView.set(encoded)
      const status = run(rgba, width, height, optionPointer, encoded.length, mask)
      if (status !== 0) {
        throw new Error(`The wireframe module failed with ${status}.`)
      }
      // A new view, as drawing may have grown the memory too.
      const maskView = new Uint8Array(memory.buffer, mask, sizes.mask)
      return {
        data: maskView.slice(),
        width,
        height,
      }
    } finally {
      release(rgba, sizes.rgba)
      release(optionPointer, sizes.options)
      release(mask, sizes.mask)
    }
  }

  /**
   * Draws the wireframe of a small test card of `size` pixels square, so that the engine optimizes the module’s functions before a real picture comes.
   * V8 runs a call into WebAssembly in the code it had as the call began, its quick baseline tier at first, and only optimizes a function for later calls, which left the first wireframe of a fresh module two to four times as slow as later ones.
   */
  warm(size = 160) {
    const data = new Uint8Array(size * size * 4)
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const disc = (x - size * 0.4) ** 2 + (y - size * 0.5) ** 2 < (size * 0.2) ** 2
        const value = disc ? 30 : 60 + 150 * x / size
        data.set([value, value * 0.8 + 30, 200 - value * 0.5, 255], (y * size + x) * 4)
      }
    }
    this.draw({
      data,
      width: size,
      height: size,
    })
  }
}
