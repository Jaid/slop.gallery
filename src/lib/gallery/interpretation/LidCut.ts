import type CuratorEye from './CuratorEye.ts'
import type {Vector3Like} from 'three/webgpu'

import {cameraPosition, float, modelWorldMatrixInverse, positionLocal, uniform, vec4} from 'three/tsl'
import {Matrix4, Vector2} from 'three/webgpu'

const placed = new Matrix4
const sized = new Matrix4

/**
 * Cuts the curator’s eye to what of it shows through a slit the painting opens in front of it, shaped like a pair of lids, wherever the camera looks from, so the painting round the slit hides the rest of it; whatever of it sticks out of the slit shows whole.
 * It wraps the eye’s material once, before it first draws, so the pipeline it compiles there is the one every gaze draws, and leaves the eye as the game draws it unless told to cut it.
 */
export default class LidCut {
  readonly uniforms = {
    /** whether it cuts the eye, 1, or leaves it whole, 0 */
    cutting: uniform(0),
    /** how far out of the image the lids stand, in the eye’s radii */
    level: uniform(0),
    /** how far the slit reaches to either corner and how far either lid stands from its middle, in the eye’s radii */
    slit: uniform(new Vector2(1, 0)),
    /** from the eye’s own space to that of the place it breaks the image at, in its radii */
    toImage: uniform(new Matrix4),
  }

  constructor(private readonly eye: CuratorEye) {
    const {cutting, level, slit, toImage} = this.uniforms
    const point = toImage.mul(vec4(positionLocal, 1)).xyz.toVar('cutPoint')
    const camera = toImage.mul(vec4(modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz, 1)).xyz
    // Where the view toward the point passes the lids.
    const through = point.xy.add(camera.xy.sub(point.xy).mul(level.sub(point.z).div(camera.z.sub(point.z).max(1e-3)))).toVar('cutThrough')
    const lid = slit.y.mul(float(1).sub(through.x.div(slit.x).pow2()))
    eye.material.maskNode = cutting.lessThan(0.5).or(point.z.greaterThan(level)).or(through.y.abs().lessThan(lid))
  }

  /** Leaves the eye whole. */
  rest() {
    this.uniforms.cutting.value = 0
  }

  /** Shows of the eye, as it is placed now, only what a slit round `at` on the image shows, for an eye `radius` meters, its lids `level` radii out of the image. */
  show(at: Vector3Like, radius: number, slit: readonly [width: number, height: number], level: number) {
    const {uniforms} = this
    uniforms.cutting.value = 1
    uniforms.level.value = level
    uniforms.slit.value.set(...slit)
    this.eye.updateMatrix()
    placed.makeTranslation(at.x, at.y, at.z).multiply(sized.makeScale(radius, radius, radius))
    uniforms.toImage.value.copy(placed).invert().multiply(this.eye.matrix)
  }
}
