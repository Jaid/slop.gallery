import murmur3 from './murmur3.ts'

// Different hash seeds for text and bytes, so text never stands in for its own UTF-8 bytes.
const textSeed = 0x73_6C_6F_70
const bytesSeed = 0x62_79_74_65
const textEncoder = new TextEncoder

/** An unsigned 32-bit integer that only depends on the given text or bytes. Text is hashed as UTF-8, a byte view only by the bytes it covers. */
export default function hash(data: Uint8Array | string) {
  return typeof data === 'string' ? murmur3(textEncoder.encode(data), textSeed) : murmur3(data, bytesSeed)
}
