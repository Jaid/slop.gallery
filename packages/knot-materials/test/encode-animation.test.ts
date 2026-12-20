import {expect, test} from 'bun:test'
import {join, resolve} from 'node:path'

import fs from 'fs-extra'

import renderKnot from '../scripts/renderKnot.ts'
import {knotsById} from '../src/main.ts'

test.skipIf(!Bun.which('ffmpeg') || !Bun.which('cjxl') || !Bun.which('jxlinfo'))('the angle loop streams 120 PNGs into a two-second transparent JPEG XL and can be replaced by AVIF', async () => {
  const folder = `test-${crypto.randomUUID()}`
  const directory = resolve(import.meta.dir, '../out/render', folder)
  const [id] = knotsById.keys()
  const filter = "format=rgba,geq=r='X/2':g='Y/2':b=120:a='if(lt(X,256),0,255)'"
  const png = new Uint8Array(await Bun.$`ffmpeg -v error -f lavfi -i nullsrc=size=512x512 -vf ${filter} -frames:v 1 -c:v png -f image2pipe -`.arrayBuffer())
  const render = (format?: 'avif') => renderKnot(id, {
    categories: ['animation'],
    folder,
    format,
    scene: async (_, run) => run(async () => png),
  })
  try {
    await render()
    const info = await Bun.$`jxlinfo -v ${join(directory, 'angles.animated.jxl')}`.text()
    expect(info).toContain('RGB+Alpha')
    expect(info).toMatch(/^num[ _]loops: 0$/imu)
    expect(info).toContain('Animation length: 2.000 seconds')
    const durations = Array.from(info.matchAll(/^frame:.*duration: ([\d.]+) ms/gimu), match => Number(match[1]))
    expect(durations).toHaveLength(120)
    expect(durations.reduce((sum, value) => sum + value, 0)).toBe(2000)
    expect(new Set(durations)).toEqual(new Set([16, 17]))
    await Bun.write(join(directory, 'closeup.jxl'), 'other category')
    await render('avif')
    const files = await fs.readdir(directory)
    expect(files.toSorted()).toEqual(['angles.animated.avif', 'closeup.jxl'])
  } finally {
    await fs.remove(directory)
  }
}, 30_000)
