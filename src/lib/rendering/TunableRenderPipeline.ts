import type {GalleryRenderPipelineOptions} from './GalleryRenderPipeline.ts'
import type {RenderPipelineSettings} from './renderPipelineSettings.ts'
import type {Camera, Object3D, Renderer} from 'three/webgpu'

import {pipelineTuning} from '../worldTuning/PipelineTuningModule.ts'
import GalleryRenderPipeline from './GalleryRenderPipeline.ts'
import {renderPipelineSettings} from './renderPipelineSettings.ts'

/** The gallery pipeline of `?development`, built from the world tuning’s values, which stay after hiding its panel, and following their uniforms live. */
export default class TunableRenderPipeline extends GalleryRenderPipeline {
  private readonly unsubscribe: () => void

  constructor(renderer: Renderer, scene: Object3D, camera: Camera, options: Omit<GalleryRenderPipelineOptions, 'settings'>) {
    super(renderer, scene, camera, {
      ...options,
      settings: {
        ...renderPipelineSettings,
        ...pipelineTuning.get(),
      },
    })
    this.unsubscribe = pipelineTuning.subscribe((tuning: Partial<RenderPipelineSettings>) => {
      for (const [node, key] of this.uniforms) {
        const value = tuning[key]
        if (value !== undefined) {
          node.value = value
        }
      }
    })
  }

  override dispose() {
    this.unsubscribe()
    super.dispose()
  }
}
