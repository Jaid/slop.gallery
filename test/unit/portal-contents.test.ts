import type {Node, Renderer, Texture} from 'three/webgpu'

import {afterEach, describe, expect, test} from 'bun:test'

import {screenUV} from 'three/tsl'
import {NodeFrame, RenderTarget, ViewportDepthTextureNode, ViewportTextureNode} from 'three/webgpu'

import {backdrop} from '../../src/lib/gallery/fusion/Backdrop.ts'
import {drawOrder} from '../../src/lib/gallery/fusion/drawOrder.ts'
import PortalCore from '../../src/lib/gallery/fusion/PortalCore.ts'
import {momentRings} from '../../src/lib/gallery/fusion/portalRings.ts'
import PortalVisuals from '../../src/lib/gallery/fusion/PortalVisuals.ts'
import {environmentSeed} from '../../src/lib/gameSeed.ts'
import SharedViewportDepthNode from '../../src/lib/rendering/SharedViewportDepthNode.ts'
import {orbRadius, orbs, promptOrbs, spookOrb, transparentOrb} from '../../src/orbs/index.ts'
import ClearOrbContents from '../../src/orbs/transparent/ClearOrbContents.ts'

/** Has the filling of the portal draw, as the renderer would once its pipeline compiled: it updates every node in its material’s graph that asks for an update after a render it drew in. */
const drawn = (core: PortalCore) => {
  const filling = core.children.find(child => child.name === 'fusion-portal-filling') as unknown as {material: {colorNode: Node}}
  filling.material.colorNode.traverse(node => {
    if (node.updateAfterType !== 'none') {
      node.updateAfter({} as NodeFrame)
    }
  })
}
const made: Array<{dispose: () => void}> = []
/** Disposed after the test. */
const kept = <Made extends {dispose: () => void}>(thing: Made) => {
  made.push(thing)
  return thing
}
afterEach(() => {
  for (const thing of made.splice(0)) {
    thing.dispose()
  }
})
test('glass shares storage per target but refreshes the depth for each ball, not each sample', () => {
  const view = kept(new RenderTarget(20, 10))
  const reflection = kept(new RenderTarget(10, 5))
  const first = new SharedViewportDepthNode(screenUV)
  const second = new SharedViewportDepthNode(screenUV)
  const copies: Array<Texture> = []
  const frame = new NodeFrame
  frame.renderer = {
    _precompilationState: null,
    getRenderTarget: () => view,
    getCanvasTarget: () => null,
    copyFramebufferToTexture: (texture: Texture) => copies.push(texture),
  } as unknown as Renderer
  frame.renderId++
  frame.updateBeforeNode(first)
  frame.updateBeforeNode(first.sample(screenUV))
  frame.updateBeforeNode(second)
  expect(copies).toHaveLength(2)
  expect(copies[1]).toBe(copies[0])
  expect(first.getTextureForReference(reflection)).not.toBe(copies[0])
  frame.renderId++
  frame.updateBeforeNode(first)
  expect(copies).toHaveLength(3)
})
test('the lens reads the room as it was right before what the portal holds drew, copied once a render for every portal', () => {
  const target = kept(new RenderTarget(20, 10))
  const copies: Array<Texture> = []
  const frame = new NodeFrame
  frame.renderer = {
    _precompilationState: null,
    getRenderTarget: () => target,
    getCanvasTarget: () => null,
    copyFramebufferToTexture: (texture: Texture) => copies.push(texture),
  } as unknown as Renderer
  const room = [backdrop.view, backdrop.depth].map(node => node.getTextureForReference(target))
  /** the copies of the room a mesh of the portal reads */
  const readsOf = (mesh: unknown) => {
    const reads = new Set<ViewportTextureNode>
    ;(mesh as {material: {colorNode: Node}}).material.colorNode.traverse(node => {
      if (node instanceof ViewportTextureNode && room.includes(node.getTextureForReference(target))) {
        reads.add(node)
      }
    })
    return reads
  }
  frame.renderId++
  for (const contents of [undefined, spookOrb.contents]) {
    const visuals = kept(new PortalVisuals(contents))
    const {backdrop: copy, core} = visuals
    const lenses = core.children.filter(child => child.name !== 'fusion-portal-glow')
    expect(copy.scale.toArray()).toEqual([0, 0, 0])
    expect(copy.frustumCulled).toBe(false)
    // after the room at 0
    expect(copy.renderOrder).toBeGreaterThan(0)
    expect(copy.renderOrder).toBeLessThan(drawOrder.solid)
    // The filling reads them with the same nodes as the disc, within a shader function.
    for (const mesh of [copy, core.getObjectByName('fusion-portal-disc')]) {
      const reads = readsOf(mesh)
      expect(new Set(reads.values().map(node => node.getTextureForReference(target).uuid))).toEqual(new Set(room.map(({uuid}) => uuid)))
      for (const node of reads) {
        frame.updateBeforeNode(node)
      }
    }
    for (const {renderOrder} of lenses) {
      expect(renderOrder).toBeGreaterThan(drawOrder.solid)
    }
  }
  expect(copies.map(({uuid}) => uuid).toSorted()).toEqual(room.map(({uuid}) => uuid).toSorted())
})
test('the filling keeps the disc’s depth separate from later draws and frees both targets’ copies with the portal', () => {
  const core = new PortalCore(momentRings, spookOrb.contents)
  const [disc, filling] = core.children as unknown as Array<{material: {opacityNode: Node}}>
  const depthOf = (node: Node) => {
    const depths = new Set<ViewportDepthTextureNode>
    node.traverse(child => {
      if (child instanceof ViewportDepthTextureNode) {
        depths.add(child)
      }
    })
    expect(depths.size).toBe(1)
    return [...depths][0]
  }
  const depth = depthOf(disc.material.opacityNode)
  expect(depthOf(filling.material.opacityNode)).toBe(depth)
  const scratch = new SharedViewportDepthNode
  let released = 0
  for (const target of [kept(new RenderTarget), kept(new RenderTarget)]) {
    const copy = depth.getTextureForReference(target)
    expect(depth.getTextureForReference(target)).toBe(copy)
    expect(copy).not.toBe(scratch.getTextureForReference(target))
    copy.addEventListener('dispose', () => {
      released++
    })
  }
  core.dispose()
  expect(released).toBe(2)
})
describe('the contents of an orb', () => {
  test('every orb holds contents of its own, which its glass is named after, a prompt orb a scene and the Transparent Orb nothing but crystal', () => {
    const names = new Set(orbs.map(orb => orb.contents.name))
    expect(names.size).toBe(orbs.length)
    for (const orb of orbs) {
      expect(kept(orb.createMaterial({radius: orbRadius})).name).toBe(`orb-${orb.contents.name}`)
    }
    expect(transparentOrb.contents.name).toBe('clear')
    // Solid crystal bends the view more than any liquid.
    for (const orb of promptOrbs) {
      expect(orb.contents.ior).toBeWithin(1.2, transparentOrb.contents.ior)
    }
  })
  test('a prompt orb shows in the portal of its fusion by its contents, the Transparent Orb by nothing', () => {
    for (const orb of promptOrbs) {
      expect(orb.ingredient(environmentSeed).look).toBe(orb.contents)
    }
    expect(transparentOrb.ingredient(environmentSeed).look).toBeUndefined()
  })
})
describe('a portal showing the contents of an orb', () => {
  test('paints them with a filling between its disc and its glow, a material of its own named after them, which covers no pixel until they show', () => {
    for (const orb of promptOrbs) {
      const core = kept(new PortalCore(momentRings, orb.contents))
      expect(core.contents).toBe(orb.contents)
      // Any grains of the moments’ rings follow.
      expect(core.children.slice(0, 3).map(child => child.name)).toEqual(['fusion-portal-disc', 'fusion-portal-filling', 'fusion-portal-glow'])
      const [disc, filling, glow] = core.children as unknown as Array<{
        frustumCulled: boolean
        material: {name: string}
        renderOrder: number
        scale: {toArray: () => Array<number>}
      }>
      expect(filling.material.name).toBe(`fusion-portal-${orb.contents.name}`)
      expect(disc.material.name).toBe('fusion-portal-disc')
      // The windows at order 0 must finish copying the view before the disc and filling share it.
      expect(disc.renderOrder).toBeGreaterThan(0)
      expect(filling.renderOrder).toBeGreaterThan(disc.renderOrder)
      expect(filling.renderOrder).toBeLessThan(glow.renderOrder)
      expect(filling.frustumCulled).toBe(false)
      expect(core.filled).toBe(false)
      expect(filling.scale.toArray()).toEqual([0, 0, 0])
      // Not before it drew, which it does once its pipeline compiled.
      expect(core.canFill).toBe(false)
      core.filled = true
      expect(core.filled).toBe(false)
      expect(filling.scale.toArray()).toEqual([0, 0, 0])
      drawn(core)
      expect(core.canFill).toBe(true)
      core.filled = true
      expect(core.filled).toBe(true)
      expect(core.uniforms.filled.value).toBe(1)
      expect(filling.scale.toArray()).toEqual([1, 1, 1])
      core.filled = false
      expect(core.uniforms.filled.value).toBe(0)
      expect(filling.scale.toArray()).toEqual([0, 0, 0])
    }
  })
  test('a portal without contents has no filling and never leaves its picture to one', () => {
    const core = kept(new PortalCore)
    expect(core.contents).toBeUndefined()
    expect(core.children.slice(0, 2).map(child => child.name)).toEqual(['fusion-portal-disc', 'fusion-portal-glow'])
    core.filled = true
    expect(core.canFill).toBe(false)
    expect(core.filled).toBe(false)
    expect(core.uniforms.filled.value).toBe(0)
  })
  test('the filling is a round patch of the disc’s quad as far as the disc shows, laid out like the quad', () => {
    const core = kept(new PortalCore(momentRings, spookOrb.contents))
    const [disc, filling] = core.children as unknown as Array<{geometry: {getAttribute: (name: string) => {
      count: number
      getX: (index: number) => number
      getY: (index: number) => number
    }}}>
    const position = filling.geometry.getAttribute('position')
    const layout = filling.geometry.getAttribute('uv')
    let reach = 0
    for (let index = 0; index < position.count; index++) {
      reach = Math.max(reach, Math.hypot(position.getX(index), position.getY(index)))
      // The quad’s own layout: its corners at ±1 lie at the corners of the unit square.
      expect(layout.getX(index)).toBeCloseTo(position.getX(index) / 2 + 0.5, 6)
      expect(layout.getY(index)).toBeCloseTo(position.getY(index) / 2 + 0.5, 6)
    }
    // The disc fades out by 1.04 of its radius, of the 3.2 the quad reaches; the patch’s straight edges reach 1.05, where the filling stops painting.
    // to the precision of the vertices’ 32-bit floats
    expect(reach * 3.2 * Math.cos(Math.PI / 64)).toBeCloseTo(1.05, 5)
    expect(reach * 3.2).toBeLessThan(1.1)
    const quad = disc.geometry.getAttribute('position')
    expect(Math.max(...Array.from({length: quad.count}, (_, index) => Math.abs(quad.getX(index))))).toBe(1)
  })
  test('takes over the visuals prepared for the same contents, and no others', () => {
    // Contents of this test’s own, which no other test prepared visuals for.
    const [mist, haze] = [new ClearOrbContents, new ClearOrbContents]
    const plain = kept(PortalVisuals.prepare())
    const misty = kept(PortalVisuals.prepare(mist))
    const hazy = kept(PortalVisuals.prepare(haze))
    expect(misty.core.contents).toBe(mist)
    expect(PortalVisuals.take(haze)).toBe(hazy)
    expect(PortalVisuals.isSpare(hazy)).toBe(false)
    // None left for these contents, so new ones, whatever else is kept.
    const fresh = kept(PortalVisuals.take(haze))
    expect(fresh).not.toBe(misty)
    expect(fresh.core.contents).toBe(haze)
    expect(PortalVisuals.isSpare(misty)).toBe(true)
    // A portal showing no contents takes none made for some.
    const bare = kept(PortalVisuals.take())
    expect(bare.core.contents).toBeUndefined()
    expect(PortalVisuals.isSpare(misty)).toBe(true)
    expect(PortalVisuals.take(mist)).toBe(misty)
    if (bare !== plain) {
      // Another test’s spare came first, so this one is still kept.
      expect(PortalVisuals.isSpare(plain)).toBe(true)
    }
  })
})
