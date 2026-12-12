import type CanvasMaterialPreparation from '../../src/lib/gallery/preparation/CanvasMaterialPreparation.tsx'
import type FramePreparation from '../../src/lib/gallery/preparation/FramePreparation.tsx'
import type FusionPreparation from '../../src/lib/gallery/preparation/FusionPreparation.tsx'
import type OrbPreparation from '../../src/lib/gallery/preparation/OrbPreparation.tsx'
import type {PartySite} from '../../src/party_effects/lib/partySite.ts'

import {afterEach, expect, spyOn, test} from 'bun:test'

import {Group, Mesh, MeshBasicNodeMaterial, PlaneGeometry} from 'three/webgpu'

import {canvasMaterialIds} from '../../src/canvas_materials/lib/canvasMaterialIds.ts'
import {frames} from '../../src/frames/index.ts'
import {pickFrame} from '../../src/frames/lib/frameChoice.ts'
import PortalVisuals from '../../src/lib/gallery/fusion/PortalVisuals.ts'
import Preparation, {patience, quietFrames} from '../../src/lib/gallery/preparation/base/Preparation.ts'
import {preparationItem, prepare, usePreparations} from '../../src/lib/gallery/preparation/index.ts'
import {prepareOrb} from '../../src/lib/gallery/preparation/OrbPreparation.tsx'
import Spares from '../../src/lib/gallery/preparation/Spares.ts'
import {environmentSeed} from '../../src/lib/gameSeed.ts'
import {loadingItems} from '../../src/lib/loadingItems.ts'
import {loadCanvasMaterial, loadFrame, loadFusion, loadOrb} from '../../src/lib/webmcp/loadPreparations.ts'
import {frostOrb, orbRadius, orbs, spookOrb, transparentOrb} from '../../src/orbs/index.ts'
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
/** where the party effects’ shows in these tests burst out */
const site: PartySite = {
  center: [0, 1.8, 0],
  floor: 0,
  normal: [0, 0, 1],
  tangent: [1, 0, 0],
}
const glassOptions = {radius: orbRadius}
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
  // What a test left waiting for later users, which the next test’s preparations would count.
  for (const orb of orbs) {
    while (orb.hasSpareGlass(glassOptions)) {
      orb.glass(glassOptions).dispose()
    }
    while (PortalVisuals.hasSpare(orb.contents)) {
      PortalVisuals.take(orb.contents).dispose()
    }
  }
  while (PortalVisuals.hasSpare()) {
    PortalVisuals.take().dispose()
  }
  for (const effect of Object.values(partyEffects)) {
    while (effect.hasSpare()) {
      effect.stage(site).dispose()
    }
  }
})
test('spares go to one taker each, the oldest that fits first', () => {
  const spares = new Spares<{radius: number}>
  const small = {radius: 1}
  const large = {radius: 2}
  const other = {radius: 1}
  expect(spares.some()).toBe(false)
  spares.put(small)
  spares.put(large)
  spares.put(other)
  expect(spares.size).toBe(3)
  expect(spares.some(spare => spare.radius === 2)).toBe(true)
  expect(spares.take(spare => spare.radius === 2)).toBe(large)
  expect(spares.has(large)).toBe(false)
  expect(spares.some(spare => spare.radius === 2)).toBe(false)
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
  // Only visuals for the next portal, as the first preparation keeps everything else compiled.
  const [initial, again] = usePreparations.getState().preparations as unknown as [FusionPreparation, FusionPreparation]
  expect(initial.again).toBe(false)
  expect(initial.keeper).toBeDefined()
  expect(again.again).toBe(true)
  expect(again.keeper).toBeUndefined()
  expect(PortalVisuals.isSpare(again.spare!)).toBe(true)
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
test('load_orb prepares the glass of an orb and of its remains, the portal showing its contents, its effect, frame and canvas material, which later balls, portals and shows take over, keeping no second one of them', async () => {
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
  expect(preparation.again).toBe(false)
  expect(preparation.contents).toBe(frostOrb.contents)
  const {effect, glass: [frost, remains], portal} = preparation
  // The portal of its fusion shows its contents, so it has visuals of its own: a fusion without them takes none of these over.
  expect(portal!.core.contents).toBe(frostOrb.contents)
  expect(PortalVisuals.isSpare(portal!)).toBe(true)
  const plain = PortalVisuals.take()
  expect(plain).not.toBe(portal)
  expect(plain.core.contents).toBeUndefined()
  plain.dispose()
  expect(frost.orb).toBe(frostOrb)
  expect(frostOrb.isSpareGlass(frost.spare!)).toBe(true)
  expect(remains.orb).toBe(transparentOrb)
  expect(transparentOrb.isSpareGlass(remains.spare!)).toBe(true)
  // A ball of another size makes its own glass.
  const other = frostOrb.glass({radius: orbRadius * 2})
  expect(other).not.toBe(frost.spare)
  expect(frostOrb.isSpareGlass(frost.spare!)).toBe(true)
  expect(transparentOrb.glass(glassOptions)).toBe(remains.spare!)
  expect(transparentOrb.isSpareGlass(remains.spare!)).toBe(false)
  const show = partyEffects.blizzard.stage(site)
  expect(show.root).toBe(effect!.spare!)
  expect(show.root.position.toArray()).toEqual([0, 1.8, 0])
  const next = await loadOrb({id: 'frost'})
  expect(next.preparation).toBe('orb-frost-2')
  // Only spares in place of those taken, the effect’s and the remains’ glass, while the first preparation’s glass of the orb and its portal’s visuals still wait.
  const [, repeat] = usePreparations.getState().preparations as unknown as [OrbPreparation, OrbPreparation]
  expect(repeat.again).toBe(true)
  expect(repeat.glass.map(({orb, spare}) => [orb.id, spare && orb.isSpareGlass(spare)])).toEqual([['frost', undefined], ['transparent', true]])
  expect(repeat.portal).toBeUndefined()
  expect(partyEffects.blizzard.isSpare(repeat.effect!.spare!)).toBe(true)
  // Telling the same about the orb as the first.
  expect(next).toEqual({
    ...await loadOrb({id: 'frost'}),
    preparation: 'orb-frost-2',
    queued: true,
  })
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
test('preparing an orb again, like picking it up after a fusion, makes spares only in place of those taken, whichever preparation made those still waiting', () => {
  const first = prepareOrb(spookOrb)
  expect(first.queued).toBe(true)
  const {preparation} = first
  expect(preparation.again).toBe(false)
  const {effect: ghosts} = preparation.effect!
  const [spook] = preparation.glass
  expect(prepareOrb(spookOrb)).toEqual({
    preparation,
    queued: false,
  })
  // What a fusion takes over as its portal opens: the portal’s visuals, the effect’s sprites and the remains’ glass.
  const visuals = PortalVisuals.take(spookOrb.contents)
  expect(visuals).toBe(preparation.portal!)
  const show = ghosts.stage(site)
  const remains = transparentOrb.glass(glassOptions)
  const again = prepareOrb(spookOrb)
  expect(again.queued).toBe(true)
  const repeat = again.preparation
  expect(repeat.again).toBe(true)
  expect(repeat.glass.map(({spare}) => spare !== undefined)).toEqual([false, true])
  expect(PortalVisuals.isSpare(repeat.portal!)).toBe(true)
  expect(ghosts.isSpare(repeat.effect!.spare!)).toBe(true)
  // Of use while something of every kind waits, the first preparation’s glass of the orb among it, which it watches as well.
  expect(prepareOrb(spookOrb).preparation).toBe(repeat)
  const ball = spookOrb.glass(glassOptions)
  expect(ball).toBe(spook.spare!)
  const third = prepareOrb(spookOrb).preparation
  expect(third).not.toBe(repeat)
  expect(third.glass.map(({spare}) => spare !== undefined)).toEqual([true, false])
  expect(third.portal).toBeUndefined()
  expect(third.effect!.spare).toBeUndefined()
  // Another orb’s preparation counts what waits for the balls of its remains too.
  const transparent = prepareOrb(transparentOrb).preparation
  expect(transparent.glass.map(({spare}) => spare)).toEqual([undefined])
  for (const disposable of [visuals, show, remains, ball]) {
    disposable.dispose()
  }
})
