import {describe, expect, spyOn, test} from 'bun:test'

import PortalShow from '../../src/components/FusionPortal/PortalShow.ts'
import {portalEnvelope} from '../../src/lib/gallery/fusion/envelope.ts'
import Fusion from '../../src/lib/gallery/fusion/Fusion.ts'
import {portalFrame} from '../../src/lib/gallery/fusion/portalFrame.ts'
import PortalVisuals from '../../src/lib/gallery/fusion/PortalVisuals.ts'
import {fusionTiming} from '../../src/lib/gallery/fusion/timing.ts'
import {fusionTransitions, readFusionTransition, rollFusionTransition} from '../../src/lib/gallery/fusion/transition.ts'
import readQueryOverrides from '../../src/lib/queryOverrides.ts'

const work = {
  id: 'work',
  position: [0, 2, 0] as [number, number, number],
  rotation: 0,
  width: 1.2,
  height: 1.2,
}
const frame = portalFrame(work, {
  floor: 0,
  room: 8,
  sides: [6, 6],
})
const spec = () => ({
  work,
  partner: {
    id: 'prop',
    kind: 'item' as const,
  },
  images: ['first', 'second'],
  latches: ['charge', 'glass'] as const,
  effects: [],
})
describe('fusion image transitions', () => {
  test('each of the four motifs occupies an equal interval of the roll', () => {
    expect(fusionTransitions).toEqual(['vortex', 'prism', 'ripple', 'scan'])
    for (const [index, id] of fusionTransitions.entries()) {
      expect(rollFusionTransition(() => index / 4)).toBe(id)
      expect(rollFusionTransition(() => (index + 1) / 4 - 1e-9)).toBe(id)
    }
  })
  test('a fusion rolls once, independently of another, and retains its choice through new images, turns, success and failure', async () => {
    const random = spyOn(Math, 'random').mockImplementationOnce(() => 0.26).mockImplementationOnce(() => 0.76)
    try {
      const success = new Fusion(spec(), {
        frame,
        timing: {
          ...fusionTiming,
          minimum: 0,
          climax: 0,
        },
      })
      const failure = new Fusion(spec(), {frame})
      expect([success.transition, failure.transition]).toEqual(['prism', 'scan'])
      expect(random).toHaveBeenCalledTimes(2)
      success.addImage('third')
      // Exercise both the intro and turns in the loop, including an image added after opening.
      for (const elapsed of [2.1, 2.6, 6.2, 7.7, 9.2, 30]) {
        portalEnvelope(elapsed, undefined, undefined, fusionTiming, {
          images: success.spec.images.length,
          ingredients: 2,
        })
        expect(success.transition).toBe('prism')
        expect(failure.transition).toBe('scan')
      }
      await success.succeed('result')
      success.emerge()
      expect(success.transition).toBe('prism')
      expect(failure.cancel()).toBe(true)
      expect(failure.transition).toBe('scan')
      expect(random).toHaveBeenCalledTimes(2)
      success.abort()
      failure.abort()
    } finally {
      random.mockRestore()
    }
  })
  test('prepared and concurrent portals keep their own uniform through the whole show', () => {
    const spare = PortalVisuals.prepare()
    spare.core.uniforms.transition.value = 3
    const other = PortalVisuals.prepare()
    other.core.uniforms.transition.value = 0
    const first = new Fusion({
      ...spec(),
      images: [],
    }, {
      frame,
      transition: 'prism',
    })
    const second = new Fusion({
      ...spec(),
      images: [],
    }, {
      frame,
      transition: 'ripple',
    })
    const firstShow = new PortalShow(first)
    const secondShow = new PortalShow(second)
    try {
      expect(firstShow.root.children).toContain(spare.root)
      expect(secondShow.root.children).toContain(other.root)
      expect(spare.core.uniforms.transition.value).toBe(1)
      expect(other.core.uniforms.transition.value).toBe(2)
      first.outcome = {
        kind: 'success',
        at: 12,
      }
      second.outcome = {
        kind: 'failure',
        at: 12,
      }
      for (const elapsed of [0, 2.1, 4.5, 6.2, 9.2, 12.1, 13]) {
        firstShow.update(elapsed)
        secondShow.update(elapsed)
        expect(spare.core.uniforms.transition.value).toBe(1)
        expect(other.core.uniforms.transition.value).toBe(2)
      }
      first.emergedAt = 13.5
      firstShow.update(13.6)
      expect(spare.core.uniforms.transition.value).toBe(1)
    } finally {
      firstShow.dispose()
      secondShow.dispose()
      first.abort()
      second.abort()
    }
  })
  test('a particular motif can be selected for a capture without rolling', () => {
    const random = spyOn(Math, 'random')
    try {
      for (const transition of fusionTransitions) {
        const fusion = new Fusion(spec(), {
          frame,
          transition,
        })
        expect(fusion.transition).toBe(transition)
        fusion.abort()
      }
      expect(random).not.toHaveBeenCalled()
    } finally {
      random.mockRestore()
    }
  })
  test('the URL override only accepts known IDs, and is reported with the other capture parameters', () => {
    for (const id of fusionTransitions) {
      expect(readFusionTransition(`?fusion_transition=${id}`)).toBe(id)
      expect(readQueryOverrides(`http://localhost/?fusion_transition=${id}`)).toEqual({fusion_transition: id})
    }
    for (const query of ['', '?fusion_transition', '?fusion_transition=PRISM', '?fusion_transition=unknown', '?transition=scan']) {
      expect(readFusionTransition(query)).toBe('')
    }
    expect(readQueryOverrides('http://localhost/?fusion_transition=unknown')).toBeUndefined()
  })
})
