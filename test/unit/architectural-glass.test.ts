import type {Node, Renderer, Texture, Vector2} from 'three/webgpu'

import {expect, spyOn, test} from 'bun:test'

import {MeshStandardNodeMaterial, NodeFrame, RenderTarget, ViewportDepthTextureNode, ViewportSharedTextureNode} from 'three/webgpu'

import {lodgeWindow} from '../../src/lib/gallery/lodge.ts'
import LodgeWindowGeometry from '../../src/lib/gallery/LodgeWindowGeometry.ts'
import ArchitecturalGlassMaterials from '../../src/lib/materials/ArchitecturalGlassMaterials.ts'
import CastFloorGlassMaterial from '../../src/lib/materials/CastFloorGlassMaterial.ts'
import ClearGlassMaterial from '../../src/lib/materials/ClearGlassMaterial.ts'
import CrownGlassMaterial from '../../src/lib/materials/CrownGlassMaterial.ts'
import VaultGlassMaterial from '../../src/lib/materials/VaultGlassMaterial.ts'

/** Visit shared parts of a shader only once, including the depth samples inside the refracted UVs. */
const nodesOf = (root: Node) => {
  const nodes = new Set<Node>
  const visit = (node: Node) => {
    if (nodes.has(node)) {
      return
    }
    nodes.add(node)
    for (const child of node.getChildren()) {
      visit(child)
    }
  }
  visit(root)
  return [...nodes]
}
test('all rays through a pane share one depth copy per target, independent of other panes and freed with the material', () => {
  const materials = new ArchitecturalGlassMaterials(true)
  const vault = new VaultGlassMaterial
  const view = new RenderTarget(20, 10)
  const reflection = new RenderTarget(10, 5)
  const copies = new Set<Texture>
  let released = 0
  try {
    for (const glass of [materials.lobby as CastFloorGlassMaterial, vault, materials.cabin as CrownGlassMaterial]) {
      const depths = nodesOf(glass.emissiveNode!).filter(node => node instanceof ViewportDepthTextureNode)
      expect(depths).toHaveLength(glass instanceof CrownGlassMaterial ? 2 : 4)
      const frame = new NodeFrame
      for (const target of [view, reflection]) {
        const drawn: Array<Texture> = []
        frame.renderer = {
          _precompilationState: null,
          getRenderTarget: () => target,
          getCanvasTarget: () => null,
          copyFramebufferToTexture: (texture: Texture) => drawn.push(texture),
        } as unknown as Renderer
        frame.renderId++
        // A sample can be the first to request the snapshot.
        for (const depth of depths.toReversed()) {
          frame.updateBeforeNode(depth)
        }
        expect(drawn).toHaveLength(1)
        expect(copies.has(drawn[0])).toBe(false)
        copies.add(drawn[0])
        drawn[0].addEventListener('dispose', () => {
          released++
        })
      }
    }
    expect(released).toBe(0)
    reflection.dispose()
    expect(released).toBe(3)
  } finally {
    materials.dispose()
    vault.dispose()
    view.dispose()
    reflection.dispose()
  }
  expect(released).toBe(6)
})
test('the Lodge windows refresh the shared color for each draw, even with one material and one camera', () => {
  const materials = new ArchitecturalGlassMaterials(true)
  const target = new RenderTarget(20, 10)
  const mirror = new RenderTarget(40, 20)
  try {
    const cabin = materials.cabin as CrownGlassMaterial
    const view = nodesOf(cabin.emissiveNode!).find(node => node instanceof ViewportSharedTextureNode)!
    const copies: Array<Texture> = []
    const frame = new NodeFrame
    let active = target
    frame.renderer = {
      _precompilationState: null,
      getRenderTarget: () => active,
      getDrawingBufferSize: (size: Vector2) => size.set(target.width, target.height),
      getCanvasTarget: () => null,
      copyFramebufferToTexture: (texture: Texture) => copies.push(texture),
    } as unknown as Renderer
    frame.updateBeforeNode(view)
    frame.updateBeforeNode(view)
    expect(copies).toHaveLength(2)
    expect(copies[1]).toBe(copies[0])
    // Alternate the native view and Cinematic’s 2× mirror. Neither must resize the other’s storage.
    for (active of [mirror, target, mirror]) {
      frame.renderId++
      frame.updateBeforeNode(view)
    }
    expect(copies[2]).not.toBe(copies[0])
    expect(copies[3]).toBe(copies[0])
    expect(copies[4]).toBe(copies[2])
    const dispose = spyOn(copies[2], 'dispose')
    mirror.dispose()
    expect(dispose).toHaveBeenCalledTimes(1)
  } finally {
    materials.dispose()
    target.dispose()
  }
})
test('fast glass shares one plain pane between lobby and cabin and gives the tunnel its own', () => {
  const materials = new ArchitecturalGlassMaterials(false)
  expect(materials.lobby).toBe(materials.cabin)
  expect(materials.lobbyWindow).toBe(materials.lobby)
  expect(materials.lobby).toBeInstanceOf(MeshStandardNodeMaterial)
  const material = materials.lobby as MeshStandardNodeMaterial
  expect(material.transparent).toBe(true)
  expect(material.depthWrite).toBe(false)
  expect(material.envMapIntensity).toBe(0)
  const tunnel = materials.tunnel as MeshStandardNodeMaterial
  expect(tunnel).not.toBe(material)
  expect(tunnel.transparent).toBe(true)
  expect(tunnel.opacity).toBeGreaterThan(0)
  expect(tunnel.opacity).toBeLessThan(0.5)
  const disposals = [material, tunnel].map(entry => spyOn(entry, 'dispose'))
  materials.dispose()
  for (const dispose of disposals) {
    expect(dispose).toHaveBeenCalledTimes(1)
  }
})
test('heavy floor glass refracts the room below through cast pavers', () => {
  const materials = new ArchitecturalGlassMaterials(true)
  const lobby = materials.lobby as CastFloorGlassMaterial
  expect(lobby).toBeInstanceOf(CastFloorGlassMaterial)
  expect(lobby.name).toBe('lobby-glass-heavy')
  // The view through the floor is refracted by the material itself, after every opaque surface below has been drawn.
  expect(lobby.transparent).toBe(true)
  expect(lobby.transmission).toBe(0)
  expect(lobby.emissiveNode).not.toBeNull()
  expect(lobby.normalNode).not.toBeNull()
  materials.dispose()
})
test('heavy tunnel glass blends over the untouched backdrop so the view stays sharp', () => {
  const materials = new ArchitecturalGlassMaterials(true)
  const tunnel = materials.tunnel as ClearGlassMaterial
  expect(tunnel).toBeInstanceOf(ClearGlassMaterial)
  expect(tunnel).not.toBeInstanceOf(CrownGlassMaterial)
  expect(tunnel.name).toBe('tunnel-glass-heavy')
  // Physical transmission would resample the backdrop through a smoothing filter.
  expect(tunnel.transmission).toBe(0)
  expect(tunnel.transparent).toBe(true)
  expect(tunnel.depthWrite).toBe(false)
  expect(tunnel.roughness).toBe(0)
  expect(tunnel.color.getHex()).toBe(0)
  expect(tunnel.opacityNode).not.toBeNull()
  expect(tunnel.emissiveNode).toBeNull()
  expect(tunnel.iridescence).toBeGreaterThan(0)
  materials.dispose()
})
test('heavy cabin glass shows its surface through ripples, haze, smudges and grime instead of reading as an empty opening', () => {
  const materials = new ArchitecturalGlassMaterials(true)
  const cabin = materials.cabin as CrownGlassMaterial
  expect(cabin).toBeInstanceOf(CrownGlassMaterial)
  expect(cabin).not.toBe(materials.tunnel)
  expect(cabin.name).toBe('cabin-glass-heavy')
  // The material bends the frame copy itself instead of using the blurring physical transmission.
  expect(cabin.transmission).toBe(0)
  expect(cabin.transparent).toBe(true)
  expect(cabin.depthWrite).toBe(false)
  expect(cabin.clearcoat).toBeGreaterThan(0)
  for (const node of [cabin.normalNode, cabin.colorNode, cabin.roughnessNode, cabin.clearcoatRoughnessNode, cabin.emissiveNode, cabin.opacityNode]) {
    expect(node).not.toBeNull()
  }
  const disposals = [cabin, materials.lobby, materials.lobbyWindow, materials.tunnel].map(material => spyOn(material, 'dispose'))
  materials.dispose()
  for (const dispose of disposals) {
    expect(dispose).toHaveBeenCalledTimes(1)
  }
})
test('each kind of glass is made once, however often it is asked for, and released once', () => {
  for (const heavy of [false, true]) {
    const materials = new ArchitecturalGlassMaterials(heavy)
    const kinds = [materials.cabin, materials.lobby, materials.lobbyWindow, materials.tunnel]
    expect([materials.cabin, materials.lobby, materials.lobbyWindow, materials.tunnel]).toEqual(kinds)
    const disposals = [...new Set(kinds)].map(material => spyOn(material, 'dispose'))
    materials.dispose()
    materials.dispose()
    for (const dispose of disposals) {
      expect(dispose).toHaveBeenCalledTimes(1)
    }
  }
})
test('the lodge pane’s UVs span its face exactly, so the cabin glass measures grime and ripples in meters', () => {
  const geometry = new LodgeWindowGeometry
  const {uv, normal} = geometry.glass.attributes
  // The pane faces the tunnel and the room along x; its UVs run along its width and height.
  for (let index = 0; index < uv.count; index++) {
    if (!(Math.abs(normal.getX(index)) === 1)) {
      continue
    }
    expect([0, 1]).toContain(uv.getX(index))
    expect([0, 1]).toContain(uv.getY(index))
  }
  const {width, height, depth} = geometry.glass.parameters
  expect([depth, height]).toEqual([lodgeWindow.width, lodgeWindow.top - lodgeWindow.bottom])
  expect(width).toBe(lodgeWindow.glassThickness)
  geometry.dispose()
})
