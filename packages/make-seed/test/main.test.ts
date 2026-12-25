import {expect, spyOn, test} from 'bun:test'

import murmur3 from '../src/lib/murmur3.ts'
import toUint16 from '../src/lib/toUint16.ts'
import makeSeed, {maximumSeed} from '../src/main.ts'

const textEncoder = new TextEncoder
const encode = (text: string) => textEncoder.encode(text)
/** How often each seed is drawn by hashing every sequence of `length` bytes. */
const countDraws = (length: number) => {
  const counts = new Uint32Array(maximumSeed)
  const bytes = new Uint8Array(length)
  for (let sequence = 0; sequence < 256 ** length; sequence++) {
    for (let index = 0; index < length; index++) {
      bytes[index] = sequence >>> index * 8
    }
    counts[makeSeed(bytes) - 1]++
  }
  return counts
}
test('the lowest and highest random draws give the first and last seeds, including 65 536 but never zero', () => {
  let byte = 0
  using random = spyOn(crypto, 'getRandomValues').mockImplementation(<T extends ArrayBufferView>(array: T) => {
    const bytes = new Uint8Array(array.buffer, array.byteOffset, array.byteLength)
    bytes.fill(byte)
    return array
  })
  expect(makeSeed()).toBe(1)
  byte = 255
  expect(makeSeed()).toBe(65_536)
  expect(random).toHaveBeenCalledTimes(2)
})
test('integers wrap in the one-based range, even as decimal strings beyond safe integer precision', () => {
  for (const [input, seed] of [[1, 1], [65_536, 65_536], [65_537, 1], [0, 65_536], [-1, 65_535], ['+00042', 42], ['9007199254740993', 1], ['-9007199254740993', 65_535]] as const) {
    expect(makeSeed(input)).toBe(seed)
  }
})
test('every seed of the range stays what it is, as a number and as its plain decimal text', () => {
  for (let seed = 1; seed <= maximumSeed; seed++) {
    expect(makeSeed(seed)).toBe(seed)
    expect(makeSeed(String(seed))).toBe(seed)
  }
  expect(makeSeed('042')).toBe(42)
  expect(makeSeed('4.2e1')).not.toBe(42)
  expect(makeSeed(' 42')).not.toBe(42)
})
test('integers keep their low 16 bits in two’s complement, as numbers and as decimal text of any length', () => {
  const integers = [0, -0, 1, -1, 65_535, 65_536, -65_536, 65_537, Number.MAX_SAFE_INTEGER, Number.MIN_SAFE_INTEGER, 2 ** 53 + 2, -(2 ** 60) - 2 ** 20, 1e20, -1e20, Number.MAX_VALUE, -Number.MAX_VALUE]
  for (const integer of integers) {
    expect(toUint16(integer)).toBe(Number(BigInt.asUintN(16, BigInt(integer))))
  }
  const texts = ['0', '-0', '+0', '00065536', '-65536', '9007199254740993', '-9007199254740993', '9'.repeat(400), `-${'7'.repeat(400)}`, '+123456789012345678901234567890']
  for (const text of texts) {
    expect(toUint16(text)).toBe(Number(BigInt.asUintN(16, BigInt(text))))
  }
  for (const input of [0.5, Infinity, Number.NaN, '', '-', '1.5', '1e3', ' 1', '0x10', '١٢']) {
    expect(() => toUint16(input)).toThrow(RangeError)
  }
})
test('text and byte views give repeatable seeds without drawing entropy', () => {
  using random = spyOn(crypto, 'getRandomValues')
  const bytes = Uint8Array.of(9, 1, 2, 3, 8)
  const seed = makeSeed(bytes.subarray(1, 4))
  expect(makeSeed(Uint8Array.of(1, 2, 3).buffer)).toBe(seed)
  for (const input of ['Hanover', '🎨', '', new Uint8Array(0), 2.5, Infinity, Number.NaN]) {
    const value = makeSeed(input)
    expect(value).toBeInteger()
    expect(value).toBeWithin(1, 65_537)
    expect(makeSeed(input)).toBe(value)
  }
  expect(makeSeed('Hanover')).not.toBe(makeSeed('Salon'))
  expect(makeSeed('abc')).not.toBe(makeSeed(encode('abc')))
  expect(makeSeed(2.5)).toBe(makeSeed('2.5'))
  expect(random).not.toHaveBeenCalled()
})
test('the hash agrees with the reference MurmurHash3 x86 32-bit', () => {
  for (const [bytes, seed, hash] of [
    [encode(''), 0, 0],
    [encode(''), 1, 0x51_4E_28_B7],
    [encode(''), 0xFF_FF_FF_FF, 0x81_F1_6F_39],
    [Uint8Array.of(0x21), 0, 0x72_66_1C_F4],
    [Uint8Array.of(0x21, 0x43, 0x65), 0, 0x7E_4A_86_34],
    [Uint8Array.of(0x21, 0x43, 0x65, 0x87), 0, 0xF5_5B_51_6B],
    [Uint8Array.of(0xFF, 0xFF, 0xFF, 0xFF), 0, 0x76_29_3B_50],
    [encode('ab'), 0x97_47_B2_8C, 0x74_87_55_92],
    [encode('abcd'), 0x97_47_B2_8C, 0xF0_47_86_27],
    [encode('Hello, world!'), 1234, 0xFA_F6_CD_B3],
    [encode('The quick brown fox jumps over the lazy dog'), 0, 0x2E_4F_F7_23],
  ] as const) {
    expect(murmur3(bytes, seed)).toBe(hash)
  }
})
test('hashing every 16-bit sequence draws at least 32 768 different seeds', () => {
  const drawn = countDraws(2).filter(count => count > 0)
  expect(drawn.length).toBeGreaterThanOrEqual(32_768)
})
test('hashing every 24-bit sequence draws every seed at least 128 times', () => {
  const [least] = countDraws(3).toSorted()
  expect(least).toBeGreaterThanOrEqual(128)
})
test('hashed seeds stay what they were, as saved worlds rely on them', () => {
  expect({
    text: makeSeed('Hanover'),
    empty: makeSeed(''),
    bytes: makeSeed(Uint8Array.of(1, 2, 3)),
    emptyBytes: makeSeed(new Uint8Array(0)),
    fraction: makeSeed(2.5),
    nan: makeSeed(Number.NaN),
  }).toEqual({
    text: 45_352,
    empty: 19_203,
    bytes: 52_076,
    emptyBytes: 15_711,
    fraction: 921,
    nan: 40_748,
  })
})
test('anything but numbers, text and bytes is refused', () => {
  for (const input of [null, {}, [1, 2], Uint16Array.of(1), 1n]) {
    expect(() => makeSeed(input as unknown as string)).toThrow(TypeError)
  }
})
