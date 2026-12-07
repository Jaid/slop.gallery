import type {ArtworkMeta} from '../../src/portfolios/index.ts'

import {expect, test} from 'bun:test'
import {sep} from 'node:path'

import {portraitRatios} from '../../src/lib/placement/portraitSlots.ts'
import Portfolio from '../../src/portfolios/base/Portfolio.ts'
import {allArtworks, portfolios} from '../../src/portfolios/index.ts'

const meta = {
  title: 'Test Work',
  creator: 'Tester',
  description: 'Only here to be tested.',
  source: 'image.jxl',
  ratio: '1:1',
} as const satisfies ArtworkMeta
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
test('a work’s meta may name the canvas material its image is on, with values for its shader parameters that must fit it', () => {
  const {artworks: [tiled, linen, empty]} = new Portfolio('Test Portfolio', {
    tiled: {
      ...meta,
      canvasMaterial: 'azulejo',
      canvasParameters: {scale: 2},
    },
    linen: {
      ...meta,
      canvasMaterial: 'linen',
    },
    empty: {
      ...meta,
      canvasMaterial: 'azulejo',
      canvasParameters: {},
    },
  })
  expect(tiled).toEqual({
    id: 'tiled',
    portfolioTitle: 'Test Portfolio',
    ...meta,
    canvasMaterial: 'azulejo',
    canvasParameters: {scale: 2},
  })
  expect(linen).toEqual({
    id: 'linen',
    portfolioTitle: 'Test Portfolio',
    ...meta,
    canvasMaterial: 'linen',
  })
  expect(empty).not.toHaveProperty('canvasParameters')
  const portfolio = (canvas: Pick<ArtworkMeta, 'canvasMaterial' | 'canvasParameters'>) => () => new Portfolio('Test Portfolio', {
    fixture: {
      ...meta,
      ...canvas,
    },
  })
  expect(portfolio({canvasParameters: {scale: 2}})).toThrow('The work fixture sets canvasParameters without a canvasMaterial.')
  expect(portfolio({
    canvasMaterial: 'azulejo',
    canvasParameters: {scale: 3},
  })).toThrow('The work fixture sets canvasParameters its canvas material doesn’t take: The shader parameter scale of azulejo must be a number from 0.4 to 2.5.')
  expect(portfolio({
    canvasMaterial: 'azulejo',
    canvasParameters: {grout: 1},
  })).toThrow('There is no shader parameter “grout”; azulejo has scale (0.4–2.5).')
  expect(portfolio({
    canvasMaterial: 'linen',
    canvasParameters: {scale: 1},
  })).toThrow('linen has none')
})
test.each(allArtworks)('$id has a $ratio image, as its meta tells', async ({ratio, source}) => {
  const size = await Bun.$`ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0:s=x ${source}`.text()
  const [width, height] = size.trim().split('x').map(Number)
  expect(width / height).toBe(portraitRatios[ratio])
})
