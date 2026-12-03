import {float, mrt, normalView, output, pass, uniform, uv, vec4, velocity} from 'three/tsl'
import {BlendMode, Color, DataUtils, HalfFloatType, Mesh, MeshBasicNodeMaterial, NodeMaterial, NormalBlending, PerspectiveCamera, PlaneGeometry, QuadMesh, RenderTarget, Scene, WebGPURenderer} from 'three/webgpu'

import KnotBokeh from '../../src/lib/rendering/KnotBokeh.ts'
import MaterialOutputsNode from '../../src/lib/rendering/MaterialOutputsNode.ts'
import {attachTransparentFocus} from '../../src/lib/rendering/transparentFocus.ts'
import TransparentSpriteOutputsNode from '../../src/lib/rendering/TransparentSpriteOutputsNode.ts'

/** A bright, soft-edged jet over a distant striped wall. Hardware depth only ever sees the wall. */
export default async function verifyTransparentFocus() {
  const width = 256
  const height = 64
  const renderer = new WebGPURenderer({canvas: document.createElement('canvas')})
  await renderer.init()
  renderer.setSize(width, height, false)
  const scene = new Scene
  const camera = new PerspectiveCamera(60, width / height, 0.1, 100)
  const geometry = new PlaneGeometry
  const wall = new MeshBasicNodeMaterial
  // Red is purely background detail; blue comes only from the transparent water.
  wall.colorNode = vec4(uv().x.mul(128).fract().step(0.5), 0, 0, 1)
  // A known motion vector below the spray catches an RG-only shader output (which would lose the source alpha needed to preserve XY).
  wall.mrtNode = new MaterialOutputsNode({velocity: vec4(-0.25, 0.125, 0, 1)})
  const backdrop = new Mesh(geometry, wall)
  backdrop.scale.set(48, 12, 1)
  backdrop.position.z = -9
  scene.add(backdrop)
  const spray = Object.assign(new MeshBasicNodeMaterial({
    color: new Color(0, 0, 4),
    depthWrite: false,
    transparent: true,
  }), {focusTransparency: true})
  spray.mrtNode = new TransparentSpriteOutputsNode
  // The card spans the viewport; its center stripe is a droplet and the rest of the card is clear air.
  const opacity = uniform(1)
  spray.opacityNode = uv().x.sub(0.5).abs().smoothstep(0.03, 0.015).mul(opacity)
  const water = new Mesh(geometry, spray)
  water.scale.set(16, 4, 1)
  water.position.z = -3
  scene.add(water)
  const scenePass = pass(scene, camera, {samples: 0})
  const outputs = mrt({
    output,
    normal: normalView,
    velocity,
  })
  for (const name of ['normal', 'velocity']) {
    outputs.setBlendMode(name, new BlendMode(NormalBlending))
  }
  scenePass.setMRT(outputs)
  const distance = uniform(4)
  const amount = uniform(1)
  const mask = attachTransparentFocus(scenePass, outputs, distance)
  const source = scenePass.getTextureNode('output')
  const bokeh = new KnotBokeh(source, scenePass.getViewZNode(), {
    amount,
    distance,
    enabled: () => amount.value > 0,
    radius: float(18),
    transparentCoverage: mask,
  })
  const target = new RenderTarget(width, height, {
    type: HalfFloatType,
    depthBuffer: false,
  })
  const material = new NodeMaterial
  material.fragmentNode = vec4(bokeh.outputNode.r, mask, bokeh.outputNode.b, 1)
  const quad = new QuadMesh(material)
  const read = async () => {
    await new Promise(requestAnimationFrame)
    renderer.setRenderTarget(target)
    quad.render(renderer)
    const pixels = await renderer.readRenderTargetPixelsAsync(target, 0, height / 2, width, 1) as Uint16Array
    return Float32Array.from(pixels, DataUtils.fromHalfFloat)
  }
  try {
    const focused = await read()
    const center = width / 2 * 4
    assert(focused[center + 1] === 1 && focused[center + 2] > 3.99, 'The jet lost its coverage or sharp highlight against the distant wall.')
    const motionIndex = scenePass.renderTarget.textures.indexOf(scenePass.getTexture('velocity'))
    const motion = await renderer.readRenderTargetPixelsAsync(scenePass.renderTarget, width / 2, height / 2, 1, 1, motionIndex) as Uint16Array
    assert(DataUtils.fromHalfFloat(motion[0]) === -0.25 && DataUtils.fromHalfFloat(motion[1]) === 0.125, 'The jet replaced the motion of the opaque surface behind it.')
    let wallContrast = 0
    for (let x = 20; x < width - 20; x++) {
      if (Math.abs(x - width / 2) <= 12) {
        continue
      }
      // The jet’s outermost soft-edge texel (2% coverage) is below `gatherCoverageLimit` and gathered: its share of the jet’s blue 4 may tint the blurred wall nearby by about 0.015, while gathering the dense core would reach tenths.
      assert(focused[x * 4 + 1] === 0 && focused[x * 4 + 2] < 0.025, 'The transparent card punched a hole or a water highlight leaked into the gather.')
      wallContrast = Math.max(wallContrast, Math.abs(focused[x * 4] - focused[(x - 1) * 4]))
    }
    backdrop.position.z = -2
    const occluded = await read()
    assert(occluded[center + 1] === 0 && occluded[center + 2] === 0, 'Water behind the wall contributed to the mask.')
    backdrop.position.z = -9
    opacity.value = 0.25
    const second = water.clone()
    scene.add(second)
    const overlap = await read()
    assert(Math.abs(overlap[center + 1] - (1 - 0.75 ** 2)) < 0.008, 'Overlapping transparent layers did not accumulate their actual fragment opacity.')
    scene.remove(second)
    opacity.value = 1
    // A broad, faint layer like mist covers every texel of the gather. If any coverage rejected a texel, nothing would be left to blur and the wall would snap back to sharp.
    const mistMaterial = Object.assign(new MeshBasicNodeMaterial({
      color: new Color(0, 0, 1),
      depthWrite: false,
      opacity: 0.05,
      transparent: true,
    }), {focusTransparency: true})
    mistMaterial.mrtNode = new TransparentSpriteOutputsNode
    const mist = new Mesh(geometry, mistMaterial)
    mist.scale.set(16, 4, 1)
    mist.position.z = -2.5
    scene.add(mist)
    const misted = await read()
    scene.remove(mist)
    mistMaterial.dispose()
    let mistedContrast = 0
    for (let x = 20; x < 90; x++) {
      mistedContrast = Math.max(mistedContrast, Math.abs(misted[x * 4] - misted[(x - 1) * 4]))
    }
    distance.value = 2 // the same jet is now behind the subject being inspected
    const distant = await read()
    assert(distant[center + 1] === 0 && distant[center + 2] < 3.9, 'Water behind the focus plane was held sharp.')
    distance.value = 4
    amount.value = 0
    const walking = await read()
    let sharpContrast = 0
    for (let x = 20; x < 90; x++) {
      sharpContrast = Math.max(sharpContrast, Math.abs(walking[x * 4] - walking[(x - 1) * 4]))
    }
    assert(sharpContrast > 0.9 && wallContrast < sharpContrast / 2, 'The wall seen through the clear part of the quad did not blur only during inspection.')
    assert(Math.abs(misted[30 * 4 + 1] - 0.05) < 0.008 && mistedContrast < sharpContrast / 2, 'The wall behind a broad, faint layer did not blur.')
    return {
      wallContrast,
      sharpContrast,
      nearHighlight: focused[center + 2],
      overlapCoverage: overlap[center + 1],
      mistedContrast,
    }
  } finally {
    renderer.setRenderTarget(null)
    bokeh.dispose()
    scenePass.dispose()
    target.dispose()
    geometry.dispose()
    spray.dispose()
    wall.dispose()
    material.dispose()
    await renderer.dispose()
  }
}

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(message)
  }
}
