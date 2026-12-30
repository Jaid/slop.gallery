import {describe, expect, test} from 'bun:test'

import {knotExhibition} from 'knot-materials/exhibition.ts'
import {knotSign} from 'knot-materials/signs.ts'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'

import KnotLabelFace, {KnotLabelFaces} from '#component/KnotLabelFace'
import {cssHex} from '#src/lib/color.ts'

import {knotDetailLine, labelAtlasColumns, labelBackground, labelHeight, labelWidth} from '../../src/components/KnotLabels/layout.ts'
import signAccentColor from '../../src/components/signAccentColor.ts'

import css from '../../src/components/KnotLabelFace/style.module.sass'

describe('Knot nameplates', () => {
  test('a complete face preserves text density and the atlas fits the current exhibition', () => {
    expect(labelWidth / labelHeight).toBeCloseTo(knotSign.width / knotSign.height)
    expect(labelWidth / knotSign.width).toBeGreaterThanOrEqual(800)
    expect(labelHeight / knotSign.height).toBeGreaterThanOrEqual(800)
    expect(labelAtlasColumns * labelWidth).toBeLessThanOrEqual(8192)
    expect(Math.ceil(knotExhibition.length / labelAtlasColumns) * labelHeight).toBeLessThanOrEqual(8192)
  })
  test('a face holds its number, title, stars, model with its mark and how it was made, ', () => {
    const exhibit = knotExhibition[0]
    const markup = renderToStaticMarkup(createElement(KnotLabelFace, {exhibit}))
    expect(markup).toContain(`width:${labelWidth}px;height:${labelHeight}px`)
    expect(markup).toContain(`background:${cssHex(labelBackground)}`)
    expect(markup).toContain(`style="background:${signAccentColor(exhibit.placeholder.color)}"`)
    expect(markup).toContain(`style="color:${signAccentColor(exhibit.placeholder.color)}">${exhibit.title}<`)
    for (const text of [exhibit.label, exhibit.title, exhibit.modelTitle, knotDetailLine(exhibit.harness, exhibit.author.model.effortLevel), Array.from({length: exhibit.rarity}, () => '★').join(' ')]) {
      expect(markup.split(`>${text}<`)).toHaveLength(2)
    }
    expect(markup.split('<img')).toHaveLength(2)
    expect(markup).toContain(`src="${exhibit.candidate.icon}"`)
    expect(markup.indexOf('<img')).toBeLessThan(markup.indexOf(`>${exhibit.modelTitle}<`))
  })
  test('a face without a mark or a way it was made leaves both out instead of leaving them empty', () => {
    const markup = renderToStaticMarkup(createElement(KnotLabelFace, {
      exhibit: {
        ...knotExhibition[0],
        candidate: undefined,
        harness: undefined,
        author: {model: {title: knotExhibition[0].modelTitle}},
      },
    }))
    expect(markup).not.toContain('<img')
    expect(markup.split(css.detail)).toHaveLength(1)
  })
  test('formats harness and thinking effort with flattenString.list semantics', () => {
    const cases = [
      [undefined, undefined, ''],
      ['', '', ''],
      ['none', undefined, 'non-agentic'],
      ['none', 'high', 'non-agentic, high effort'],
      ['Codex', undefined, 'Codex'],
      [undefined, 'high', 'high effort'],
      ['Codex', 'high', 'Codex, high effort'],
    ] as const
    for (const [harness, effortLevel, expected] of cases) {
      expect(knotDetailLine(harness, effortLevel)).toBe(expected)
      const markup = renderToStaticMarkup(createElement(KnotLabelFace, {
        exhibit: {
          ...knotExhibition[0],
          harness,
          author: {
            model: {
              title: knotExhibition[0].modelTitle,
              effortLevel,
            },
          },
        },
      }))
      // An empty one leaves its line out.
      expect(markup.split(css.detail)).toHaveLength(expected ? 2 : 1)
      if (expected) {
        expect(markup).toContain(`>${expected}<`)
      }
    }
  })
  test('the atlas lays every face out row by row, where the instanced batch looks for it', () => {
    const exhibits = knotExhibition.slice(0, labelAtlasColumns + 2)
    const markup = renderToStaticMarkup(createElement(KnotLabelFaces, {exhibits}))
    expect(markup).toContain(`grid-template-columns:repeat(${labelAtlasColumns}, ${labelWidth}px)`)
    expect(markup).toContain(`width:${labelAtlasColumns * labelWidth}px`)
    const positions = exhibits.map(exhibit => markup.indexOf(`>${exhibit.title}<`))
    expect(positions.every(position => position > 0)).toBe(true)
    expect(positions).toEqual(positions.toSorted((a, b) => a - b))
  })
})
test('one through five stars are shown, and none for an unknown rarity while the rest of the face stays', () => {
  for (const rarity of [1, 2, 3, 4, 5] as const) {
    const markup = renderToStaticMarkup(createElement(KnotLabelFace, {
      exhibit: {
        ...knotExhibition[0],
        rarity,
      },
    }))
    expect(markup).toContain(`>${Array.from({length: rarity}, () => '★').join(' ')}<`)
  }
  const exhibit = {
    ...knotExhibition[0],
    rarity: 0 as const,
  }
  const markup = renderToStaticMarkup(createElement(KnotLabelFace, {exhibit}))
  expect(markup).toContain(`>${exhibit.title}<`)
  expect(markup).toContain(`>${exhibit.modelTitle}<`)
  expect(markup).not.toContain('★')
})
