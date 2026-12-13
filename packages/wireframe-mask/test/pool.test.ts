import {afterAll, describe, expect, test} from 'bun:test'

import WireframePool, {WireframeModule} from '../src/main.ts'
import card from './card.ts'

const pool = new WireframePool({workers: 2})
afterAll(() => pool.dispose())
describe('pool', () => {
  test('draws pixels in its workers as the module does on this thread', async () => {
    const module = await WireframeModule.load()
    const picture = card(300, 200)
    const drawn = await pool.draw(picture, {options: {relax: 4}})
    expect(drawn.width).toBe(300)
    expect(drawn.height).toBe(200)
    expect(drawn.milliseconds).toBeGreaterThan(0)
    expect(drawn.data).toEqual(module.draw(picture, {relax: 4}).data)
    // The caller keeps its pixels.
    expect(picture.data).toHaveLength(300 * 200 * 4)
  })
  test('draws more pictures than it has workers', async () => {
    const sizes = [64, 96, 128, 160, 192]
    const drawn = await Promise.all(sizes.map(width => pool.draw(card(width, width))))
    expect(drawn.map(({width}) => width)).toEqual(sizes)
  })
  test('takes an aborted picture out of the line', async () => {
    const controller = new AbortController
    const busy = [pool.draw(card(400, 400)), pool.draw(card(400, 400))]
    const waiting = pool.draw(card(400, 400), {signal: controller.signal})
    controller.abort(new Error('not needed'))
    await expect(waiting).rejects.toThrow('not needed')
    await Promise.all(busy)
    await expect(pool.draw(card(8, 8), {signal: AbortSignal.abort()})).rejects.toThrow()
  })
  test('passes errors on and keeps drawing', async () => {
    await expect(pool.draw({
      data: new Uint8Array(3),
      width: 2,
      height: 2,
    })).rejects.toThrow('bytes of RGBA')
    const drawn = await pool.draw(card(32, 32))
    expect(drawn.width).toBe(32)
  })
  test('refuses to draw once disposed', async () => {
    const short = new WireframePool({workers: 1})
    const running = short.draw(card(500, 500))
    short.dispose()
    await expect(running).rejects.toThrow('disposed')
    await expect(short.draw(card(8, 8))).rejects.toThrow('disposed')
  })
})
