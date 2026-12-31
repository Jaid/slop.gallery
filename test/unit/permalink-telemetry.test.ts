import {expect, test} from 'bun:test'

import recordPermalink from '../../src/lib/telemetry/recordPermalink.ts'
import SlopGalleryTelemetry from '../../src/lib/telemetry/SlopGalleryTelemetry.ts'

const encoder = new TextEncoder
const decoder = new TextDecoder
const pack = (state: Record<string, unknown>) => encoder.encode(JSON.stringify(state)).toBase64({
  alphabet: 'base64url',
  omitPadding: true,
})
/** What `recordPermalink` logs of `search`, as the message of its one record. */
const recorded = async (search: string) => {
  const bodies: Array<string> = []
  const telemetry = new SlopGalleryTelemetry({
    endpoints: {logs: 'https://logs.test/insert/jsonline?_stream_fields=service.name'},
    baseUrl: 'http://gallery.test/',
    interval: false,
    fetch: async (_url, init) => {
      bodies.push(decoder.decode(init.body as Uint8Array))
      return new Response(null, {status: 200})
    },
  })
  recordPermalink(telemetry, search)
  await telemetry.flush()
  await telemetry.shutdown()
  const record = JSON.parse(bodies.join('\n').trim().split('\n', 1)[0]) as Record<string, unknown>
  expect(record['event.name']).toBe('gallery.permalink.read')
  return JSON.parse(record._msg as string) as {
    input: string
    output: Record<string, unknown>
  }
}
test('the permalink goes out as gallery.permalink.read with the query as given, without its leading question mark, as input', async () => {
  const search = '?audio&telemetry&logs_ingestion_endpoint=https%3A%2F%2Flogs.test%2Finsert%2Fjsonline&item=prop-orb-spook,%20prop-orb-horror'
  const {input} = await recorded(search)
  expect(input).toBe(search.slice(1))
  expect(await recorded('')).toEqual({
    input: '',
    output: {},
  })
})
test('the permalink output is what read-permalink reads, packed state included', async () => {
  const {output} = await recorded(`?audio&fov=70&data=${pack({
    room: 'sienna',
    flying: true,
  })}`)
  expect(output).toEqual({
    audio: '',
    fov: '70',
    room: 'sienna',
    flying: true,
  })
})
