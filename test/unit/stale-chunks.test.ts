import {afterEach, expect, spyOn, test} from 'bun:test'

import {refetchChunk} from '../../src/lib/staleChunks.ts'

const fetchSpy = spyOn(globalThis, 'fetch')
afterEach(() => {
  fetchSpy.mockReset()
})
test('a chunk counts as served once it arrives past the browser’s cache as itself, not as the page a server answers for a file it doesn’t know', async () => {
  fetchSpy.mockResolvedValueOnce(new Response('export {}', {headers: {'content-type': 'application/javascript'}}))
  expect(await refetchChunk('/Forge-abc.js')).toBe(true)
  expect(fetchSpy.mock.calls[0][0]).toBe('/Forge-abc.js')
  expect(fetchSpy.mock.calls[0][1]?.cache).toBe('reload')
  fetchSpy.mockResolvedValueOnce(new Response('<!doctype html>', {headers: {'content-type': 'text/html; charset=utf-8'}}))
  expect(await refetchChunk('/Forge-abc.js')).toBe(false)
  fetchSpy.mockResolvedValueOnce(new Response('', {status: 404}))
  expect(await refetchChunk('/Forge-abc.js')).toBe(false)
  fetchSpy.mockRejectedValueOnce(new TypeError('Failed to fetch'))
  expect(await refetchChunk('/Forge-abc.js')).toBe(false)
})
