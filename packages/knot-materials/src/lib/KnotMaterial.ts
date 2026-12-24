import type {KnotSegments} from '../geometry.ts'
import type {Texture} from 'three/webgpu'

import {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {defaultKnotSegments} from '../geometry.ts'

export default abstract class KnotMaterial extends MeshPhysicalNodeMaterial {
  /** Optional opaque interior, owned by this material and rendered beneath its shell on the same topology. */
  coreMaterial?: MeshPhysicalNodeMaterial
  /** How many times the shell is drawn, one right after the other. `instanceIndex` tells the passes apart, so a transparent shell can blend its layers in order. */
  passes = 1
  /** How finely the mesh is cut, for the shell and its core: a number of cells spread evenly over the tube, each of them two triangles, or `{along, around}` to choose both axes. Vertices only matter to what `positionNode` moves and to the outline, so more of them pay off for sculpted relief, at least four per repeat of its smallest feature, and few of them make a faceted knot. */
  segments: KnotSegments = defaultKnotSegments

  constructor(environment: Texture, envMapIntensity = 0.9) {
    super({
      envMap: environment,
      envMapIntensity,
    })
  }

  override dispose() {
    this.coreMaterial?.dispose()
    super.dispose()
  }
}
