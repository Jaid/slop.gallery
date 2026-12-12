import type {MinimapPose} from '../../src/lib/minimapPlayer.ts'

import {expect, test} from 'bun:test'

import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'

import SandboxMinimap from '../../src/components/SandboxMinimap/index.tsx'
import sandbox from '../../src/worlds/sandbox/cell.ts'

const pose: MinimapPose = {
  position: [1, 1.6, -2],
  direction: [1, 0, 0],
}
test('the Sandbox’s map frames the Cell’s floor plan with the player on it, the room alone while a door shuts its north wall', () => {
  const html = renderToStaticMarkup(createElement(SandboxMinimap, {
    floor: 'base',
    pose,
  }))
  const cell = sandbox.room('cell')
  const [width, depth] = cell.size
  const [x, z, frameWidth, frameDepth] = cell.map!.frame
  expect([x, x + frameWidth, z, z + frameDepth]).toEqual([-width / 2, width / 2, -depth / 2, depth / 2])
  expect(html).toContain(`viewBox="${x - 1} ${z - 1} ${frameWidth + 2} ${frameDepth + 2}"`)
  expect(html).toContain('data-room="cell"')
  expect(html).toContain('translate(1 -2) rotate(90)')
})
test('the Sandbox has a single floor, so its map stays empty for the lower and the upper one', () => {
  for (const floor of ['lower', 'upper'] as const) {
    expect(renderToStaticMarkup(createElement(SandboxMinimap, {
      floor,
      pose,
    }))).toBe('')
  }
})
test('the pause menu shows the Sandbox’s map of its base floor wherever the player stands', () => {
  const cell = sandbox.room('cell')
  for (const position of [cell.spawn.position, [1, 1.6, -2], [0, 0, 0]] as const) {
    expect(sandbox.mapFloor(cell, [...position])).toBe('base')
  }
})
