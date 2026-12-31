import type {EgoDump, EgoDumpHit, EgoState} from 'ego-player'

import {expect, spyOn, test} from 'bun:test'
import {resolve} from 'node:path'

import stringifyClank from 'stringify-clank'
import {BoxGeometry, Mesh, MeshBasicMaterial, PerspectiveCamera, Scene} from 'three/webgpu'

import EgoDiagnostics from '../../packages/ego-player/src/EgoDiagnostics.ts'

test('player dumps are development-only, name the page host, join separate hit logs, respect disabled telemetry and only download screenshots with ?dump_screenshot', async () => {
  const source = resolve(import.meta.dir, '../../src/lib/telemetry/recordPlayerDump.ts')
  const scene = new Scene
  const camera = new PerspectiveCamera
  const geometry = new BoxGeometry
  const material = new MeshBasicMaterial
  const mesh = new Mesh(geometry, material)
  mesh.position.z = -3.123456789
  const behind = mesh.clone()
  behind.position.z = -5
  scene.add(mesh, behind)
  const diagnostics = new EgoDiagnostics(scene, camera)
  const point = {
    x: 0,
    y: 0,
    z: 0,
  }
  const dump = diagnostics.capture({
    active: true,
    crouching: false,
    flying: false,
    grounded: true,
    position: point,
    velocity: point,
  } satisfies EgoState, {dump: true})
  expect(dump.hits).toHaveLength(2)
  const dir = spyOn(console, 'dir').mockImplementation(() => {})
  const warn = spyOn(console, 'warn').mockImplementation(() => {})
  const info = spyOn(console, 'info').mockImplementation(() => {})
  const clipboard: Array<string> = []
  const clipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText: async (text: string) => {
        clipboard.push(text)
      },
    },
  })
  try {
    for (const [enabled, sound, audioFails, development, screenshot] of [[true, true, false, true, true], [false, true, false, true, false], [true, false, false, true, false], [false, false, false, true, true], [true, true, true, true, false], [false, true, true, true, true], [true, true, false, false, true]]) {
      const build = await Bun.build({
        entrypoints: [source],
        target: 'bun',
        plugins: [
          {
            name: 'isolated-dump-adapters',
            setup(builder) {
              builder.onLoad({filter: /recordPlayerDump\.ts$/u}, async () => ({
                loader: 'ts',
                contents: `${await Bun.file(source).text()}\nexport {telemetry}; export {played} from "../audio/soundEffects.ts"; export {default as SoundEngine} from "../audio/SoundEngine.ts"; export {screenshots} from "./saveDumpScreenshot.ts"`,
              }))
              builder.onLoad({filter: /telemetry[/\\]index\.ts$/u}, () => ({
                loader: 'ts',
                contents: `export const telemetry = ${enabled ? "{sessionId: 'dump-test', records: [], log(...args) {this.records.push(args)}}" : 'null'}`,
              }))
              builder.onLoad({filter: /lib[/\\]gallery\.ts$/u}, () => ({
                loader: 'ts',
                contents: `export const useGallery = {getState: () => ({room: 'lobby', active: null, held: null, inspecting: null, locked: true, sound: ${sound}})}`,
              }))
              builder.onLoad({filter: /audio[/\\]SoundEngine\.ts$/u}, () => ({
                loader: 'ts',
                contents: `export default class SoundEngine {static requests = 0; static get() {this.requests++; return {resume: async () => {${audioFails ? "throw new Error('Unavailable')" : ''}}}}}`,
              }))
              builder.onLoad({filter: /audio[/\\]soundEffects\.ts$/u}, () => ({
                loader: 'ts',
                contents: 'export const played = []; export const playSoundEffect = (_sound, id) => played.push(id)',
              }))
              builder.onLoad({filter: /lib[/\\]developmentMode\.ts$/u}, () => ({
                loader: 'ts',
                contents: `export const isDevelopmentMode = ${development}`,
              }))
              builder.onLoad({filter: /telemetry[/\\]saveDumpScreenshot\.ts$/u}, () => ({
                loader: 'ts',
                contents: 'export const screenshots = []; export default async name => {screenshots.push(name)}',
              }))
              builder.onLoad({filter: /telemetry[/\\]dumpScreenshot\.ts$/u}, () => ({
                loader: 'ts',
                contents: `export const isSavingDumpScreenshots = ${screenshot}`,
              }))
              builder.onLoad({filter: /lib[/\\]queryOverrides\.ts$/u}, () => ({
                loader: 'ts',
                contents: `export default () => (${enabled ? '{development: true, seed: 42, graphics: true}' : 'undefined'})`,
              }))
              builder.onLoad({filter: /worlds[/\\]current\.ts$/u}, () => ({
                loader: 'ts',
                contents: "export default {id: 'knottingham', title: 'Knottingham'}",
              }))
            },
          },
        ],
      })
      expect(build.success).toBe(true)
      const module = await import(`data:text/javascript;base64,${Buffer.from(await build.outputs[0].text()).toBase64()}`) as {
        default: (dump: EgoDump) => void
        played: Array<string>
        playerDumpHandler: ((dump: EgoDump) => void) | undefined
        screenshots: Array<string>
        SoundEngine: {requests: number}
        telemetry: {
          records: Array<[string, {
            attributes: Record<string, unknown>
            level: string
          }]>
        } | null
      }
      if (!development) {
        // Without ?development the player gets no handler, so X stays unbound and ego-player skips its diagnostics.
        expect(module.playerDumpHandler).toBeUndefined()
        continue
      }
      expect(module.playerDumpHandler).toBe(module.default)
      // Outside a page there is no host; the sound flag doubles as the switch between both.
      const hosted = sound
      if (hosted) {
        Object.defineProperty(globalThis, 'location', {
          configurable: true,
          value: {hostname: 'vite.tower.lan'},
        })
      }
      try {
        module.playerDumpHandler!(dump)
      } finally {
        delete (globalThis as {location?: unknown}).location
      }
      await Bun.sleep(0)
      expect(module.screenshots).toEqual(screenshot ? [`knottingham-${dump.id}`] : [])
      expect(module.played).toEqual(sound && !audioFails ? ['SFX-04'] : [])
      expect(module.SoundEngine.requests).toBe(sound ? 1 : 0)
      const context = {
        world: 'knottingham',
        room: 'lobby',
        locked: true,
        ...enabled ? {sessionId: 'dump-test'} : {},
      }
      const query = enabled ? {query: {
        development: true,
        seed: 42,
        graphics: true,
      }} : {}
      expect(dir).toHaveBeenLastCalledWith({
        ...dump,
        context,
        ...query,
      }, {depth: null})
      const {id, time, ...details} = dump
      const payload = stringifyClank({
        ...details,
        context,
        ...hosted ? {host: 'vite.tower.lan'} : {},
        ...query,
      })
      const copied = clipboard.pop()!
      expect(copied).toMatch(/^<details><summary>Knottingham at \d{2} [A-Z][a-z]{2} \d{4} \d{2}:\d{2}<\/summary><dump /u)
      expect(copied).toEndWith(`<dump id=${id} date="${time}">${payload}</dump></details>`)
      if (!enabled) {
        continue
      }
      const records = module.telemetry!.records
      expect(records).toHaveLength(1 + dump.hits.length)
      const summary = JSON.parse(records[0][0]) as EgoDump & {
        hit: EgoDumpHit | null
        hitCount: number
      }
      expect(summary.hit!.point).toEqual(dump.hits[0].point)
      expect(summary.hits).toBeUndefined()
      expect(summary.hitCount).toBe(dump.hits.length)
      expect(records[0][1].attributes).toMatchObject({
        'event.name': 'ego.dump',
        'dump.id': dump.id,
      })
      for (const [index, hit] of dump.hits.entries()) {
        const [text, {attributes}] = records[index + 1]
        expect(attributes).toMatchObject({
          'event.name': 'ego.dump.hit',
          'dump.id': dump.id,
          'hit.index': index,
        })
        expect(JSON.parse(text)).toEqual(hit)
      }
    }
  } finally {
    dir.mockRestore()
    warn.mockRestore()
    info.mockRestore()
    if (clipboardDescriptor) {
      Object.defineProperty(navigator, 'clipboard', clipboardDescriptor)
    } else {
      delete (navigator as {clipboard?: unknown}).clipboard
    }
    geometry.dispose()
    material.dispose()
  }
})
