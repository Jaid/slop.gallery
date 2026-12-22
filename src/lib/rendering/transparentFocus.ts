import type {MRTNode, Node, PassNode, Texture} from 'three/webgpu'

import {Fn, output, positionView, vec4} from 'three/tsl'
import {BlendMode, NormalBlending} from 'three/webgpu'

import {backgroundAt} from './KnotBokeh.ts'

/** An alpha-blended material that should stay sharp on the near side of the inspection focus plane, even where scene depth sees through it. */
export type FocusTransparency = {readonly focusTransparency: true}

/** Accumulate visible foreground water in one byte in the existing scene pass. No water draw has to change its depth writes or geometry outputs. */
export function attachTransparentFocus(scene: PassNode, outputs: MRTNode, distance: Node<'float'>) {
  outputs.outputNodes.focusCoverage = Fn(builder => {
    const material = builder.material!
    if ('focusTransparency' in material && material.focusTransparency === true && !material.depthWrite) {
      return vec4(backgroundAt(positionView.z.negate(), distance).oneMinus(), 0, 0, output.a)
    }
    // Opaque occluders erase coverage; unrelated alpha-blended surfaces attenuate it like the water underneath. Additive effects leave it alone.
    return vec4(0, 0, 0, material.transparent ? (material.blending === NormalBlending ? output.a : 0) : 1)
  })()
  outputs.setBlendMode('focusCoverage', new BlendMode(NormalBlending))
  const mask = scene.getTextureNode('focusCoverage')
  storeAs(mask.value, 'r8unorm')
  if (outputs.has('velocity')) {
    // TRAA reads only XY. R8 + RG16F cost less than the previous RGBA16F motion buffer, including on 32-byte adapters.
    storeAs(scene.getTexture('velocity'), 'rg16float')
  }
  return mask.r
}

// Three types internalFormat for WebGL only. On WebGPU it takes the GPU format verbatim. Keep the shader output vec4 so the blend unit still receives source alpha even when it stores only R or RG.
function storeAs(texture: Texture, internalFormat: GPUTextureFormat) {
  Object.assign(texture, {internalFormat})
}
