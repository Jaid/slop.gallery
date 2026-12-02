import type {BufferGeometry, Camera, Material, Object3D} from 'three/webgpu'

import {clamp} from 'math'
import {ConstantAlphaFactor, CustomBlending, OneMinusSrcAlphaFactor, SrcAlphaFactor, Vector3} from 'three/webgpu'

import {graphicsProfile} from './graphicsMode.ts'
import {getInspectionFocus, getInspectionFocusDistance} from './playerView.ts'

/** the meters past the focus distance over which a surface lets go of the focus, so it never pops as the camera moves */
const release = 1
const middle = new Vector3

/**
 * The blending of a transparent surface that writes no depth, like falling water or spray, and yet stays sharp while it is the subject of the focus (the intro’s orbit, V-viewing), together with {@link holdFocus} as its mesh’s `onBeforeRender`.
 *
 * The inspection blur (`KnotBokeh`) tells background from subject by depth, so it finds only what lies behind such a surface and blurs the surface along with it. Colors blend as with `NormalBlending`. Only the alpha written to the scene’s target differs: a constant blend factor takes each fragment’s opacity out of it, so it ends up as the share of the pixel no held surface covers, and only that share blurs. The scene’s alpha is 1 everywhere else (above it under additive sprites) and the canvas is opaque, so the mark costs no render target, no pass and no draw. The constant is dynamic state, set per draw, so holding and letting go compiles nothing.
 */
export const focusHoldBlending = {
  blending: CustomBlending,
  blendSrc: SrcAlphaFactor,
  blendDst: OneMinusSrcAlphaFactor,
  blendSrcAlpha: ConstantAlphaFactor,
  blendDstAlpha: OneMinusSrcAlphaFactor,
  // 1 blends like `NormalBlending`, which leaves the target’s alpha at 1, and 0 holds the focus.
  blendAlpha: 1,
} as const

/** The blend constant of a surface as far from the camera as `depth`, in meters along its view: 0 holds the focus, which the surface does while one is on and it lies within its distance, and 1 lets go, a meter past it at the latest. */
export function focusHoldAlpha(depth: number) {
  return getInspectionFocus() ? clamp((depth - getInspectionFocusDistance()) / release, 0, 1) : 1
}

/**
 * The `onBeforeRender` of a mesh whose material has the {@link focusHoldBlending}: holds the focus by where the middle of the mesh’s bounds lies, which is within the focus for every part of its subject. Seen behind another subject, the surface blurs with whatever is behind it, like before.
 */
export function holdFocus(this: Object3D, _renderer: unknown, _scene: unknown, camera: Camera, geometry: BufferGeometry, material: Material) {
  // Only Heavy graphics focus, and only they have nothing else read the alpha a surface leaves behind.
  if (!graphicsProfile.postprocessing) {
    return
  }
  if (!geometry.boundingSphere) {
    geometry.computeBoundingSphere()
  }
  material.blendAlpha = focusHoldAlpha(-middle.copy(geometry.boundingSphere!.center).applyMatrix4(this.matrixWorld).applyMatrix4(camera.matrixWorldInverse).z)
}
