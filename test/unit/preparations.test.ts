import type CanvasMaterialPreparation from '../../src/lib/gallery/preparation/CanvasMaterialPreparation.tsx'
import type FramePreparation from '../../src/lib/gallery/preparation/FramePreparation.tsx'
import type OrbPreparation from '../../src/lib/gallery/preparation/OrbPreparation.tsx'

import {afterEach, expect, spyOn, test} from 'bun:test'

import {Group, Mesh, MeshBasicNodeMaterial, PlaneGeometry} from 'three/webgpu'

import {canvasMaterialIds} from '../../src/canvas_materials/lib/canvasMaterialIds.ts'
import {frames} from '../../src/frames/index.ts'
import {pickFrame} from '../../src/frames/lib/frameChoice.ts'
import PortalVisuals from '../../src/lib/gallery/fusion/PortalVisuals.ts'
import Preparation, {patience, quietFrames} from '../../src/lib/gallery/preparation/base/Preparation.ts'
import {preparationItem, prepare, usePreparations} from '../../src/lib/gallery/preparation/index.ts'
import Spares from '../../src/lib/gallery/preparation/Spares.ts'
import {environmentSeed} from '../../src/lib/gameSeed.ts'
import {loadingItems} from '../../src/lib/loadingItems.ts'
import {loadCanvasMaterial, loadFrame, loadFusion, loadOrb} from '../../src/lib/webmcp/loadPreparations.ts'
import {frostOrb, orbRadius, transparentOrb} from '../../src/orbs/index.ts'
import {partyEffects} from '../../src/party_effects/index.ts'

/** a preparation of a mesh React would mount and one it makes itself, which a later user may take over */
class TestPreparation extends Preparation {
  readonly spare = new Group

  constructor(key: string, id: string) {
    super(key, id)
    this.keepSpare(() => this.spare.parent === null || this.spare.parent === this.root)
  }

  protected override get objects() {
    return [this.spare]
  }

  render() {
    return null
  }
}
const mesh = () => new Mesh(new PlaneGeometry, new MeshBasicNodeMaterial)
const isLoading = (preparation: Preparation) => loadingItems().includes(preparation.loadingItem)
/** Advances every frame from now on by a frame each, like `Preparations` does: all of them take in the frame, then the earliest with a part waiting draws it. */
const frame = (preparations: ReadonlyArray<Preparation>, othersLoading = false) => {
  for (const preparation of preparations) {
    preparation.advance(othersLoading)
  }
  for (const preparation of preparations) {
    if (preparation.reveal()) {
      return
    }
  }
}
afterEach(() => {
  for (const preparation of usePreparations.getState().preparations) {
    preparation.finish()
  }
  usePreparations.setState({preparations: []})
})
test('spares go to one taker each, the oldest that fits first', () => {
  const spares = new Spares<{radius: number}>
  const small = {radius: 1}
  const large = {radius: 2}
  const other = {radius: 1}
  spares.put(small)
  spares.put(large)
  spares.put(other)
  expect(spares.size).toBe(3)
  expect(spares.take(spare => spare.radius === 2)).toBe(large)
  expect(spares.has(large)).toBe(false)
  expect(spares.take()).toBe(small)
  expect(spares.take(spare => spare.radius === 2)).toBeUndefined()
  expect(spares.has(other)).toBe(true)
  expect(spares.take()).toBe(other)
  expect(spares.take()).toBeUndefined()
})
test('preparing the same again finds the last preparation of its key until a user took over its spares', () => {
  const first = prepare('test', (key, id) => new TestPreparation(key, id))
  expect(first.queued).toBe(true)
  expect(first.preparation.id).toBe('test-1')
  expect(first.preparation.key).toBe('test')
  expect(isLoading(first.preparation)).toBe(true)
  expect(first.preparation.loadingItem).toBe(`${preparationItem}test-1`)
  const again = prepare('test', (key, id) => new TestPreparation(key, id))
  expect(again.queued).toBe(false)
  expect(again.preparation).toBe(first.preparation)
  expect(prepare('other', (key, id) => new TestPreparation(key, id)).preparation.id).toBe('other-1')
  // A user takes the spare over, so the next call prepares anew.
  const user = new Group
  user.add(first.preparation.spare)
  const next = prepare('test', (key, id) => new TestPreparation(key, id))
  expect(next.queued).toBe(true)
  expect(next.preparation.id).toBe('test-2')
  expect(usePreparations.getState().preparations.map(preparation => preparation.id)).toEqual(['test-1', 'other-1', 'test-2'])
})
test('parts draw one a frame among all preparations, and a preparation is done once nothing changed for a while with nothing else loading, then hides and keeps what it drew', () => {
  const {preparation: first} = prepare('first', (key, id) => new TestPreparation(key, id))
  const {preparation: second} = prepare('second', (key, id) => new TestPreparation(key, id))
  const rendered = mesh()
  const another = mesh()
  // What React mounts into its root, before the first frame.
  first.root.add(rendered, another)
  first.mount()
  second.mount()
  frame([first, second])
  // React’s parts hide until their turn, which goes to the first preparation’s first part, what it makes itself.
  expect(first.spare.parent).toBe(first.root)
  expect(rendered.visible).toBe(false)
  expect(another.visible).toBe(false)
  frame([first, second])
  expect(rendered.visible).toBe(true)
  expect(another.visible).toBe(false)
  frame([first, second])
  expect(another.visible).toBe(true)
  expect(second.spare.parent).toBeNull()
  frame([first, second])
  expect(second.spare.parent).toBe(second.root)
  // Drawn whatever the frustum holds, as they cover no pixel.
  expect(rendered.frustumCulled).toBe(false)
  for (let count = 0; count < quietFrames + 5; count++) {
    frame([first, second], true)
  }
  expect(first.done).toBe(false)
  let quiet = 0
  while (!first.done && quiet < 100) {
    frame([first, second])
    quiet++
  }
  expect(quiet).toBe(quietFrames)
  expect(second.done).toBe(true)
  expect(isLoading(first)).toBe(false)
  expect(first.root.visible).toBe(false)
  expect(first.root.children).toEqual([rendered, another, first.spare])
  expect(first.root.scale.toArray()).toEqual([0, 0, 0])
})
test('a change in what a preparation draws, like a material swapped in for a decoded image, keeps it going', () => {
  const {preparation} = prepare('test', (key, id) => new TestPreparation(key, id))
  const image = mesh()
  preparation.root.add(image)
  preparation.mount()
  for (let count = 0; count < quietFrames; count++) {
    frame([preparation])
  }
  expect(preparation.done).toBe(false)
  image.material = new MeshBasicNodeMaterial
  for (let count = 0; count < quietFrames; count++) {
    frame([preparation])
  }
  expect(preparation.done).toBe(false)
  frame([preparation])
  expect(preparation.done).toBe(true)
})
test('a spare taken over before its turn never joins the preparation, and one that waits past its patience is done anyway', () => {
  const {preparation} = prepare('test', (key, id) => new TestPreparation(key, id))
  preparation.mount()
  const user = new Group
  user.add(preparation.spare)
  frame([preparation])
  expect(preparation.spare.parent).toBe(user)
  const warn = spyOn(console, 'warn').mockImplementation(() => {})
  try {
    expect(preparation.advance(true, preparation.queuedAt + patience + 1)).toBe(true)
    expect(warn).toHaveBeenCalledTimes(1)
  } finally {
    warn.mockRestore()
  }
  expect(preparation.done).toBe(true)
  expect(isLoading(preparation)).toBe(false)
})
test('a portal opening takes over the visuals a fusion’s preparation drew, after which load_fusion prepares new ones', () => {
  const first = loadFusion()
  expect(first).toEqual({
    preparation: 'fusion-1',
    queued: true,
    done: false,
  })
  expect(loadFusion()).toEqual({
    ...first,
    queued: false,
  })
  const taken = PortalVisuals.take()
  expect(PortalVisuals.isSpare(taken)).toBe(false)
  const next = loadFusion()
  expect(next.queued).toBe(true)
  expect(next.preparation).toBe('fusion-2')
  // Nothing kept, so new visuals for the next portal.
  PortalVisuals.take()
  const fresh = PortalVisuals.take()
  expect(fresh).not.toBe(taken)
  for (const visuals of [taken, fresh]) {
    visuals.dispose()
  }
})
test('load_frame prepares a frame once and fails for an unknown one, listing the frames', () => {
  expect(loadFrame({id: 'louis'})).toEqual({
    preparation: 'frame-louis-1',
    queued: true,
    done: false,
    frame: 'louis',
  })
  expect(loadFrame({id: 'louis'}).queued).toBe(false)
  expect(() => loadFrame({id: 'cardboard'})).toThrow(/There is no frame “cardboard”\. Frames: classic, .*louis/u)
  const [preparation] = usePreparations.getState().preparations as unknown as [FramePreparation]
  expect(preparation.key).toBe('frame-louis')
  expect(preparation.frame).toBe(frames.louis)
})
test('load_canvas_material prepares a canvas material once and fails for an unknown one, listing the canvas materials', () => {
  expect(loadCanvasMaterial({id: 'linen'})).toEqual({
    preparation: 'canvas-material-linen-1',
    queued: true,
    done: false,
    canvasMaterial: 'linen',
  })
  expect(loadCanvasMaterial({id: 'linen'}).queued).toBe(false)
  expect(loadCanvasMaterial({id: 'impasto'}).preparation).toBe('canvas-material-impasto-1')
  expect(() => loadCanvasMaterial({id: 'velvet'})).toThrow(`There is no canvas material “velvet”. Canvas materials: ${canvasMaterialIds.join(', ')}.`)
  const [preparation] = usePreparations.getState().preparations as unknown as [CanvasMaterialPreparation]
  expect(preparation.key).toBe('canvas-material-linen')
  expect(preparation.canvasMaterial).toBe('linen')
  expect(isLoading(preparation)).toBe(true)
})
test('load_orb prepares the glass of an orb and of its remains, the portal showing its contents, its effect, frame and canvas material, which later balls, portals and shows take over', async () => {
  expect(await loadOrb({id: 'frost'})).toEqual({
    preparation: 'orb-frost-1',
    queued: true,
    done: false,
    orb: 'frost',
    // The Frost Orb’s result wears one of two frames, whichever this game rolled.
    frame: pickFrame(environmentSeed, frostOrb.frame),
    canvasMaterial: 'snow-crust',
    effect: 'blizzard',
    contents: true,
    remains: 'transparent',
    mood: 'frost',
  })
  const again = await loadOrb({id: 'frost'})
  expect(again.queued).toBe(false)
  await expect(loadOrb({id: 'plasma'})).rejects.toThrow(/There is no orb “plasma”\. Orbs: christmas, frost, .*transparent/u)
  const [preparation] = usePreparations.getState().preparations as unknown as [OrbPreparation]
  const {effect, glass: [frost, remains], portal} = preparation
  // The portal of its fusion shows its contents, so it has visuals of its own: a fusion without them takes none of these over.
  expect(portal!.spare.core.contents).toBe(frostOrb.contents)
  expect(portal!.keeper.core.contents).toBe(frostOrb.contents)
  expect(PortalVisuals.isSpare(portal!.spare)).toBe(true)
  expect(PortalVisuals.isSpare(portal!.keeper)).toBe(false)
  const plain = PortalVisuals.take()
  expect(plain).not.toBe(portal!.spare)
  expect(plain.core.contents).toBeUndefined()
  plain.dispose()
  expect(frost.orb).toBe(frostOrb)
  expect(frostOrb.isSpareGlass(frost.spare)).toBe(true)
  expect(frostOrb.isSpareGlass(frost.keeper)).toBe(false)
  expect(remains.orb).toBe(transparentOrb)
  expect(transparentOrb.isSpareGlass(remains.spare)).toBe(true)
  // A ball of another size makes its own glass.
  const other = frostOrb.glass({radius: orbRadius * 2})
  expect(other).not.toBe(frost.spare)
  expect(frostOrb.isSpareGlass(frost.spare)).toBe(true)
  expect(transparentOrb.glass({radius: orbRadius})).toBe(remains.spare)
  expect(transparentOrb.isSpareGlass(remains.spare)).toBe(false)
  const show = partyEffects.blizzard.stage({
    center: [0, 1.8, 0],
    floor: 0,
    normal: [0, 0, 1],
    tangent: [1, 0, 0],
  })
  expect(show.root).toBe(effect!.spare)
  expect(show.root.position.toArray()).toEqual([0, 1.8, 0])
  const next = await loadOrb({id: 'frost'})
  expect(next.preparation).toBe('orb-frost-2')
  other.dispose()
  show.dispose()
})
test('load_orb prepares no portal for an orb the portal shows nothing of, like the Transparent Orb, whose portal is any fusion’s', async () => {
  expect(await loadOrb({id: 'transparent'})).toEqual({
    preparation: 'orb-transparent-1',
    queued: true,
    done: false,
    orb: 'transparent',
    contents: false,
  })
  const [preparation] = usePreparations.getState().preparations as unknown as [OrbPreparation]
  expect(preparation.portal).toBeUndefined()
  expect(preparation.glass.map(glass => glass.orb)).toEqual([transparentOrb])
})
