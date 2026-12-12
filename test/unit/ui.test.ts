import {expect, test} from 'bun:test'

import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'

import ArtworkDropOverlay from '#component/ArtworkDropOverlay'

test('the drop overlay distinguishes placement in front of the player, collecting under the pause menu and rejected images', () => {
  for (const [collecting, rejected, title] of [
    [false, false, 'Make an entrance.'],
    [true, false, 'Straight into the collection.'],
    [false, true, 'Not quite a canvas.'],
    [true, true, 'Not quite a canvas.'],
  ] as const) {
    const html = renderToStaticMarkup(createElement(ArtworkDropOverlay, {
      collecting,
      rejected,
    }))
    expect(html).toContain(title)
    expect(html).toContain('data-testid="drop-overlay"')
    expect(html).not.toContain('class="undefined')
  }
})
