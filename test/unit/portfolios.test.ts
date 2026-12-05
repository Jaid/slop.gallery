import {expect, test} from 'bun:test'
import {sep} from 'node:path'

import {portraitRatios} from '../../src/lib/placement/portraitSlots.ts'
import {allArtworks, portfolios} from '../../src/portfolios/index.ts'

test('every work has an ID of its own across all portfolios', () => {
  const ids = new Set(allArtworks.map(artwork => artwork.id))
  expect(ids.size).toBe(allArtworks.length)
})
test('every work lives in its portfolio’s folder named after its ID, with its image and maybe a narration', async () => {
  for (const [portfolioId, portfolio] of Object.entries(portfolios)) {
    expect(portfolio.artworks.length).toBeGreaterThan(0)
    for (const {id, source, narration} of portfolio.artworks) {
      expect(id).toMatch(/^[a-z]+(?:-[a-z]+)*$/)
      // Bun imports them as their files, which the build names by their content.
      const folder = ['src', 'portfolios', portfolioId, 'artworks', id].join(sep)
      expect(source).toEndWith(`${folder}${sep}image.jxl`)
      expect(await Bun.file(source).exists()).toBe(true)
      if (!narration) {
        continue
      }
      expect(narration.audio).toEndWith(`${folder}${sep}narration.opus`)
      expect(await Bun.file(narration.audio).exists()).toBe(true)
    }
  }
})
test.each(allArtworks)('$id has a $ratio image, as its meta tells', async ({ratio, source}) => {
  const size = await Bun.$`ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0:s=x ${source}`.text()
  const [width, height] = size.trim().split('x').map(Number)
  expect(width / height).toBe(portraitRatios[ratio])
})
