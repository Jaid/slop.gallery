import type {MinimapPose} from '../../src/lib/minimapPlayer.ts'

import {expect, test} from 'bun:test'

import {knotBays, knotExhibition} from 'knot-materials/exhibition.ts'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'

import KnotStudyMap from '../../src/components/KnotStudyMap/index.tsx'
import KnottinghamMinimap from '../../src/components/KnottinghamMinimap/index.tsx'
import {knotGalleryBounds, knotGallerySize} from '../../src/lib/gallery/knotGallery.ts'
import knottingham from '../../src/worlds/knottingham/index.ts'

const pose: MinimapPose = {
  position: [-14, 1.6, -9],
  direction: [1, 0, 0],
}
test('Knottingham minimap has a transparent hall outline, no visible labels and a positioned player', () => {
  const html = renderToStaticMarkup(createElement(KnottinghamMinimap, {
    floor: 'base',
    pose,
  }))
  expect(html).toMatch(/<rect[^>]+fill="none"/u)
  expect(html).not.toContain('<text')
  expect(html.match(/data-knot=/gu)).toHaveLength(knotExhibition.length)
  expect(html).toContain('translate(-14 -9) rotate(90)')
  for (const item of knotExhibition) {
    const knotMarkerPattern = new RegExp(`<circle[^>]+data-knot="${item.id}"[^>]*>`, 'u')
    const circle = knotMarkerPattern.exec(html)?.[0]
    expect(circle).toContain(`cx="${item.position[0]}"`)
    expect(circle).toContain(`cy="${item.position[2]}"`)
  }
})
test('the detailed map labels every candidate row and item without an opaque floor', () => {
  const html = renderToStaticMarkup(createElement(KnotStudyMap, {pose}))
  expect(html).toMatch(/<rect[^>]+fill="none"/u)
  expect(html).toContain('<text')
  for (const bay of knotBays) {
    expect(html).toContain(`>${bay.candidate.title}</text>`)
  }
  for (const item of knotExhibition) {
    expect(html).toContain(`>${item.label}</text>`)
  }
})
test('minimap viewBox and hall outline share the dynamically sized room', () => {
  const html = renderToStaticMarkup(createElement(KnottinghamMinimap, {
    floor: 'base',
    pose,
  }))
  expect(html).toContain(`viewBox="${knotGalleryBounds.minX - 1} ${knotGalleryBounds.northZ - 1} ${knotGallerySize[0] + 2} ${knotGallerySize[2] + 2}"`)
  const outline = /<rect[^>]+fill="none"[^>]*>/u.exec(html)?.[0]
  expect(outline).toContain(`x="${knotGalleryBounds.minX}"`)
  expect(outline).toContain(`y="${knotGalleryBounds.northZ}"`)
  expect(outline).toContain(`width="${knotGallerySize[0]}"`)
  expect(outline).toContain(`height="${knotGallerySize[2]}"`)
})
test('Knottingham has a single floor, so its map stays empty for the lower and the upper one', () => {
  for (const floor of ['lower', 'upper'] as const) {
    expect(renderToStaticMarkup(createElement(KnottinghamMinimap, {
      floor,
      pose,
    }))).toBe('')
  }
})
test('the pause menu shows Knottingham’s map of its base floor wherever the player stands', () => {
  const arena = knottingham.room('arena')
  for (const position of [arena.spawn.position, [-14, 1.6, -9], [0, 0, 0]] as const) {
    expect(knottingham.mapFloor(arena, [...position])).toBe('base')
  }
})
