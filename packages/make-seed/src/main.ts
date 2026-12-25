import hash from './lib/hash.ts'

export type SeedInput = ArrayBuffer | Uint8Array | number | string

/** an integer in plain decimal digits, signed or not */
const integerPattern = /^[+-]?\d+$/u
const rollSeed = () => crypto.getRandomValues(new Uint32Array(1))[0]

/** Rolls uniformly from all unsigned 32-bit integers without an input. An integer, as a number or as decimal text, keeps its low 32 bits, so one of that range stays what it is; other text, numbers and bytes are hashed. */
export default function makeSeed(input?: SeedInput) {
  if (input === undefined) {
    return rollSeed()
  }
  if (typeof input === 'number' && Number.isInteger(input) || typeof input === 'string' && integerPattern.test(input)) {
    return Number(BigInt.asUintN(32, BigInt(input)))
  }
  if (typeof input === 'number' || typeof input === 'string') {
    return hash(String(input))
  }
  if (input instanceof ArrayBuffer) {
    return hash(new Uint8Array(input))
  }
  if (input instanceof Uint8Array) {
    return hash(input)
  }
  throw new TypeError('A seed input has to be a number, a string, a Uint8Array or an ArrayBuffer.')
}
