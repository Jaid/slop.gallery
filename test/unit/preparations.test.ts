import type CanvasMaterialPreparation from '../../src/lib/gallery/preparation/CanvasMaterialPreparation.tsx'
import type FramePreparation from '../../src/lib/gallery/preparation/FramePreparation.tsx'
import type FusionPreparation from '../../src/lib/gallery/preparation/FusionPreparation.tsx'
import type OrbPreparation from '../../src/lib/gallery/preparation/OrbPreparation.tsx'
import type {PartySite} from '../../src/party_effects/lib/partySite.ts'
import type {BufferGeometry} from 'three/webgpu'

import {afterEach, expect, spyOn, test} from 'bun:test'

import {Group, Mesh, MeshBasicNodeMaterial, PlaneGeometry} from 'three/webgpu'

import {canvasMaterialIds} from '../../src/canvas_materials/lib/canvasMaterialIds.ts'
import {frames} from '../../src/frames/index.ts'
import {pickFrame} from '../../src/frames/lib/frameChoice.ts'
import {rolledInhalation} from '../../src/inhalations/choice.ts'
import {scoreWindow} from '../../src/lib/audio/inhalation/choice.ts'
import {scoreFor} from '../../src/lib/audio/inhalation/score.ts'
import SoundEngine from '../../src/lib/audio/SoundEngine.ts'
import PortalVisuals from '../../src/lib/gallery/fusion/PortalVisuals.ts'
import {fusionTiming} from '../../src/lib/gallery/fusion/timing.ts'
import Preparation, {patience, quietFrames} from '../../src/lib/gallery/preparation/base/Preparation.ts'
import {reserveResultFrame, takeFrameGeometry} from '../../src/lib/gallery/preparation/frameGeometry.ts'
import {preparationItem, prepare, usePreparations} from '../../src/lib/gallery/preparation/index.ts'
import {prepareOrb} from '../../src/lib/gallery/preparation/OrbPreparation.tsx'
import Spares from '../../src/lib/gallery/preparation/Spares.ts'
import {useGallery} from '../../src/lib/gallery/store.ts'
import {environmentSeed} from '../../src/lib/gameSeed.ts'
import {loadingItems} from '../../src/lib/loadingItems.ts'
import {loadCanvasMaterial, loadFrame, loadFusion, loadOrb, loadPartyEffect, loadPlacement} from '../../src/lib/webmcp/loadPreparations.ts'
import {frostOrb, orbRadius, orbs, spookOrb, transparentOrb} from '../../src/orbs/index.ts'
import {partyEffects} from '../../src/party_effects/index.ts'
import audioFixture from './audioFixture.ts'

/** a preparation of a mesh React would mount and one it makes itself, which a later user may take over */
class TestPreparation extends Preparation {
  readonly spare = new Group

  constructor(key: string, id: string) {
    super(key, id)
    this.objects.add(this.spare)
  }

  override get spent() {
    return this.spare.parent !== null && this.spare.parent !== this.root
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
  expect(PortalVisuals.hasSpare()).toBe(true)
  // Nothing kept, so new visuals for the next portal.
  PortalVisuals.take().dispose()
  const fresh = PortalVisuals.take()
  expect(fresh).not.toBe(taken)
  for (const visuals of [taken, fresh]) {
    visuals.dispose()
  }
})
test('preparations silently share noise and prepare each burst’s own reverb, even when sound comes on after the visuals were queued', async () => {
  const {sound} = useGallery.getState()
  const {context, buffers, sources} = audioFixture()
  const prepareContext = spyOn(SoundEngine, 'prepareContext').mockReturnValue(context as unknown as AudioContext)
  const original = Object.getOwnPropertyDescriptor(globalThis, 'ConvolverNode')
  const impulses: Array<AudioBuffer> = []
  Object.defineProperty(globalThis, 'ConvolverNode', {
    configurable: true,
    value: class {
      constructor(_context: BaseAudioContext, {buffer}: {buffer: AudioBuffer}) {
        impulses.push(buffer)
      }
    },
  })
  try {
    useGallery.setState({sound: false})
    loadFusion()
    await loadOrb({id: 'frost'})
    loadPartyEffect({id: 'ghosts'})
    expect(prepareContext).not.toHaveBeenCalled()
    useGallery.setState({sound: true})
    expect(loadFusion().queued).toBe(false)
    loadFusion()
    // The selected score is synthesized off-thread. Both warmups share that job and create no playing sources.
    const {length} = scoreWindow(fusionTiming)
    const score = await scoreFor(context as unknown as AudioContext, rolledInhalation(environmentSeed), length)
    expect(score.bed).toHaveLength(length)
    expect(buffers).toHaveLength(4)
    expect(impulses).toHaveLength(2)
    expect(impulses[0]).not.toBe(impulses[1])
    const repeated = await loadOrb({id: 'frost'})
    expect(repeated.queued).toBe(false)
    expect(impulses).toHaveLength(3)
    loadPartyEffect({id: 'blizzard'})
    expect(impulses).toHaveLength(3)
    for (const id of Object.keys(partyEffects)) {
      loadPartyEffect({id})
      loadPartyEffect({id})
    }
    expect(impulses).toHaveLength(2 + Object.keys(partyEffects).length)
    expect(buffers).toHaveLength(impulses.length + 2)
    expect(sources).toHaveLength(0)
    expect(context.resume).not.toHaveBeenCalled()
  } finally {
    useGallery.setState({sound})
    prepareContext.mockRestore()
    if (original) {
      Object.defineProperty(globalThis, 'ConvolverNode', original)
    } else {
      Reflect.deleteProperty(globalThis, 'ConvolverNode')
    }
  }
})
test('placement stays prepared and does not change the work in hand', () => {
  const held = useGallery.getState().held
  const first = loadPlacement()
  expect(first.queued).toBe(true)
  expect(loadingItems()).toContain(`preparation:${first.preparation}`)
  const [placement] = usePreparations.getState().preparations
  placement.finish()
  expect(loadPlacement()).toEqual({
    ...first,
    done: true,
    queued: false,
  })
  expect(useGallery.getState().held).toBe(held)
})
test('a standalone burst and an orb share a single spare, which detaches on use and is replenished on request', async () => {
  const input = {id: 'blizzard'} as const
  expect(() => loadPartyEffect({id: 'toString'})).toThrow('There is no party effect')
  const first = loadPartyEffect(input)
  expect(first.effect).toBe(input.id)
  expect(loadPartyEffect(input).queued).toBe(false)
  const [prepared] = usePreparations.getState().preparations
  prepared.mount()
  expect(prepared.reveal()).toBe(true)
  expect(prepared.reveal()).toBe(false)
  const [sprites] = prepared.root.children
  await loadOrb({id: 'frost'})
  const show = partyEffects.blizzard.stage(site)
  expect(sprites).toBe(show.root)
  expect(prepared.root.children).toHaveLength(0)
  expect(partyEffects.blizzard.hasSpare()).toBe(false)
  show.dispose()
  expect(loadPartyEffect(input).queued).toBe(true)
  expect(loadPartyEffect(input).queued).toBe(false)
})
test('load_frame and load_orb keep one moulding per exact size and a portal reserves its own until emergence', async () => {
  const size = {
    width: 1.312,
    height: 0.937,
  }
  const id = pickFrame(environmentSeed, frostOrb.frame)
  const kind = frames[id]
  const build = spyOn(kind, 'createGeometry')
  const work = {
    id: 'first',
    frame: 'classic' as const,
    ...size,
  }
  try {
    const loaded = await loadOrb({
      id: 'frost',
      ...size,
    })
    expect(loaded.geometry).toEqual(size)
    expect(loadFrame({
      id,
      ...size,
    }).geometry).toEqual(size)
    expect(build).toHaveBeenCalledTimes(1)
    const [spare] = build.mock.results
    expect(reserveResultFrame(work, 'classic', size)).toBeUndefined()
    const reservation = reserveResultFrame(work, id, size)!
    expect(build).toHaveBeenCalledTimes(1)
    // The portal draws the very moulding the result takes over.
    expect(spare.value).toBe(reservation.geometry)
    const other = takeFrameGeometry(kind, size.width, size.height, 'another')
    expect(other).not.toBe(spare.value)
    other.dispose()
    const exact = takeFrameGeometry(kind, size.width, size.height, work.id)
    expect(spare.value).toBe(exact)
    const dispose = spyOn(exact, 'dispose')
    reservation.release()
    expect(dispose).not.toHaveBeenCalled()
    exact.dispose()
    loadFrame({
      id,
      ...size,
    })
    const wrong = takeFrameGeometry(kind, size.height, size.width, work.id)
    expect(build).toHaveBeenCalledTimes(4)
    wrong.dispose()
    const {release: cancel} = reserveResultFrame(work, id, size)!
    expect(build).toHaveBeenCalledTimes(4)
    const unused = spyOn(build.mock.results[2].value as BufferGeometry, 'dispose')
    cancel()
    cancel()
    expect(unused).toHaveBeenCalledTimes(1)
  } finally {
    build.mockRestore()
  }
})
test('load_frame prepares a frame once and fails for an unknown one, listing the frames', () => {
  expect(loadFrame({id: 'marly'})).toEqual({
    preparation: 'frame-marly-1',
    queued: true,
    done: false,
    frame: 'marly',
  })
  expect(loadFrame({id: 'marly'}).queued).toBe(false)
  expect(() => loadFrame({id: 'cardboard'})).toThrow(/There is no frame “cardboard”\. Frames: classic, .*marly/u)
  const [preparation] = usePreparations.getState().preparations as unknown as [FramePreparation]
  expect(preparation.key).toBe('frame-marly')
  expect(preparation.frame).toBe(frames.marly)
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
  const first = await loadOrb({id: 'frost'})
  expect(first.preparation).toMatch(/^orb-frost-\d+$/u)
  expect(first).toEqual({
    preparation: first.preparation,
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
  preparation.mount()
  while (preparation.reveal()) {
    // Draw every part before the handoff.
  }
  const parts = [...preparation.root.children]
  expect(parts).toHaveLength(4)
  // A plain portal and a ball of another size need their own visuals and glass.
  const plain = PortalVisuals.take()
  expect(plain.core.contents).toBeUndefined()
  const other = frostOrb.glass({radius: orbRadius * 2})
  expect(frostOrb.hasSpareGlass(glassOptions)).toBe(true)
  expect(preparation.root.children).toEqual(parts)
  const remains = transparentOrb.glass(glassOptions)
  const show = partyEffects.blizzard.stage(site)
  expect(parts).toContain(show.root)
  expect(parts.some(part => part instanceof Mesh && part.material === remains)).toBe(true)
  expect(show.root.position.toArray()).toEqual([0, 1.8, 0])
  expect(preparation.root.children).toHaveLength(2)
  const next = await loadOrb({id: 'frost'})
  expect(next.preparation).not.toBe(first.preparation)
  // Replace only the effect and the remains. The portal and the ball still wait in the first preparation.
  const [, repeat] = usePreparations.getState().preparations
  expect(repeat.again).toBe(true)
  repeat.mount()
  while (repeat.reveal()) {
    // Draw every replacement.
  }
  expect(repeat.root.children).toHaveLength(2)
  expect(next).toEqual({
    ...await loadOrb({id: 'frost'}),
    preparation: next.preparation,
    queued: true,
  })
  const portal = PortalVisuals.take(frostOrb.contents)
  const ball = frostOrb.glass(glassOptions)
  expect(parts).toContain(portal.root)
  expect(parts.some(part => part instanceof Mesh && part.material === ball)).toBe(true)
  expect(preparation.root.children).toHaveLength(0)
  expect(prepareOrb(frostOrb, 'pickup').queued).toBe(true)
  for (const disposable of [plain, other, remains, show, portal, ball]) {
    disposable.dispose()
  }
})
test('load_orb prepares only glass and the work for an orb with no contents', async () => {
  expect(await loadOrb({id: 'transparent'})).toEqual({
    preparation: 'orb-transparent-1',
    queued: true,
    done: false,
    orb: 'transparent',
    contents: false,
  })
  expect(PortalVisuals.hasSpare()).toBe(false)
  expect(transparentOrb.hasSpareGlass(glassOptions)).toBe(true)
})
test('pickup uses a WebMCP warmup even after the ball took its glass, and only the tool replaces that glass', async () => {
  const first = await loadOrb({id: 'spook'})
  const ball = spookOrb.glass(glassOptions)
  const held = prepareOrb(spookOrb, 'pickup')
  expect(held.preparation.id).toBe(first.preparation)
  expect(held.queued).toBe(false)
  expect(spookOrb.hasSpareGlass(glassOptions)).toBe(false)
  // Taken before the preparation mounted: it never draws the ball’s glass.
  held.preparation.mount()
  while (held.preparation.reveal()) {
    // Draw every remaining part.
  }
  expect(held.preparation.root.children).toHaveLength(3)
  const loaded = await loadOrb({id: 'spook'})
  expect(loaded.queued).toBe(true)
  const replacement = prepareOrb(spookOrb).preparation
  replacement.mount()
  expect(replacement.reveal()).toBe(true)
  expect(replacement.reveal()).toBe(false)
  replacement.finish()
  spookOrb.glass(glassOptions).dispose()
  expect(replacement.empty).toBe(true)
  expect(prepareOrb(spookOrb, 'pickup').queued).toBe(false)
  expect(prepareOrb(spookOrb).queued).toBe(true)
  expect(usePreparations.getState().preparations).not.toContain(replacement)
  ball.dispose()
})
test('a held ball needs no second glass, even after a fusion, and an early handoff leaves the whole portal visible', () => {
  const {preparation} = prepareOrb(spookOrb, 'pickup')
  expect(spookOrb.hasSpareGlass(glassOptions)).toBe(false)
  expect(transparentOrb.hasSpareGlass(glassOptions)).toBe(true)
  expect(prepareOrb(spookOrb, 'pickup').queued).toBe(false)
  preparation.mount()
  frame([preparation])
  const [root] = preparation.root.children
  const visibleMeshes = () => {
    let count = 0
    root.traverseVisible(child => {
      if (child instanceof Mesh) {
        count++
      }
    })
    return count
  }
  expect(visibleMeshes()).toBe(1)
  frame([preparation])
  expect(visibleMeshes()).toBe(2)
  const visuals = PortalVisuals.take(spookOrb.contents)
  expect(root).toBe(visuals.root)
  expect(root.parent).toBeNull()
  root.traverse(child => expect(child.visible).toBe(true))
  const show = partyEffects[preparation.effect!].stage(site)
  const remains = transparentOrb.glass(glassOptions)
  expect(preparation.reveal()).toBe(false)
  expect(preparation.root.children).toHaveLength(0)
  const repeat = prepareOrb(spookOrb, 'pickup')
  expect(repeat.queued).toBe(true)
  expect(repeat.preparation.again).toBe(true)
  expect(spookOrb.hasSpareGlass(glassOptions)).toBe(false)
  expect(PortalVisuals.hasSpare(spookOrb.contents)).toBe(true)
  expect(show.effect.hasSpare()).toBe(true)
  expect(transparentOrb.hasSpareGlass(glassOptions)).toBe(true)
  // WebMCP can also come second, adding just the missing glass, and counts another preparation’s spare.
  expect(prepareOrb(transparentOrb).queued).toBe(true)
  expect(prepareOrb(spookOrb).queued).toBe(true)
  expect(spookOrb.hasSpareGlass(glassOptions)).toBe(true)
  transparentOrb.glass(glassOptions).dispose()
  expect(transparentOrb.hasSpareGlass(glassOptions)).toBe(false)
  for (const disposable of [visuals, show, remains]) {
    disposable.dispose()
  }
})
test('finishing a partial warmup restores every mesh before handing off the portal', () => {
  const {preparation} = prepareOrb(spookOrb, 'pickup')
  preparation.mount()
  frame([preparation])
  preparation.finish()
  const portal = PortalVisuals.take(spookOrb.contents)
  expect(portal.root.parent).toBeNull()
  portal.root.traverse(child => expect(child.visible).toBe(true))
  expect(preparation.reveal()).toBe(false)
  portal.dispose()
})
