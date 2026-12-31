import {expect, test} from 'bun:test'

import {narrationWords} from 'use-narrator/core'

import transcriptFor from '../../src/lib/audio/transcript.ts'
import Portfolio from '../../src/portfolios/base/Portfolio.ts'
import {allArtworks} from '../../src/portfolios/index.ts'

const fixture = new Portfolio('Fixture', {
  greeting: {
    title: 'Hi',
    description: 'Bye',
    ratio: '1:1',
    source: 'image.jxl',
    narration: {
      audio: 'narration.opus',
      // The title and description are separated by a blank line and the description gets a full stop.
      characters: [[0, 0.1], [0.1, 0.2], null, null, [1, 1.1], [1.1, 1.2], [1.2, 1.3], null],
    },
  },
})
// Run `bun scripts/alignNarrations.ts` when this fails after a bundled narration or the text it reads changed.
test('a portfolio times each narration against exactly the text it reads', () => {
  expect(fixture.artworks[0].narration?.timing?.words).toMatchObject([{
    start: 0,
    end: 0.2,
  }, {
    start: 1,
    end: 1.3,
  }])
  for (const artwork of Iterator.concat(fixture.artworks, allArtworks)) {
    if (!artwork.narration) {
      continue
    }
    const text = transcriptFor(artwork)
    const timing = artwork.narration.timing
    expect(timing, artwork.id).toBeDefined()
    expect(timing!.words.map(({from, to}) => ({
      from,
      to,
    }))).toEqual(narrationWords(text))
    expect(timing!.characters).toHaveLength(text.length)
    for (const [index, span] of timing!.characters!.entries()) {
      expect(span === null, `${artwork.id} character ${index} “${text[index]}”`).toBe(!/['a-z’]/i.test(text[index]))
    }
    for (const [index, word] of timing!.words.entries()) {
      expect(word.end).toBeGreaterThanOrEqual(word.start)
      expect(word.start).toBeGreaterThanOrEqual(timing!.words[index - 1]?.start ?? 0)
    }
  }
})
