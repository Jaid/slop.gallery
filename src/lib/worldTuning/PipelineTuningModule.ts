import type {RenderPipelineSetting, RenderPipelineSettings} from '#src/lib/rendering/renderPipelineSettings.ts'
import type {TuningGroup} from './controls.ts'

import {isHeavy} from '#src/lib/rendering/graphicsMode.ts'
import {renderPipelineSettings, renderPipelineStructure} from '#src/lib/rendering/renderPipelineSettings.ts'

import TuningModule from './base/TuningModule.ts'
import {scaleOptions, tuningControls} from './controls.ts'

/** how the names of the settings it tunes start; the graphics mode alone decides the others, as what belongs to the lighting, like the bloom and the sun’s shafts, is tuned outside of the game */
const tunedSettings = ['antiAliasing', 'contactShadow', 'dither', 'mirrorReflection', 'reflectionResolutionScale', 'screenSpace', 'vignette'] as const

type PipelineTuning = Pick<RenderPipelineSettings, Extract<RenderPipelineSetting, `${typeof tunedSettings[number]}${string}`>>

const {group, percent, range, select, toggle} = tuningControls<PipelineTuning>()
const structure: ReadonlySet<string> = new Set(renderPipelineStructure)

/**
 * The passes of heavy graphics’ render pipeline and their settings, but for the lighting’s: the ambient occlusion, the sun’s shafts and the bloom. Checkboxes switch passes, which builds the pipeline anew, and sliders change its uniforms live.
 * It starts from the pipeline of the page’s preset; only Heavy and Cinematic expose these controls.
 */
export default class PipelineTuningModule extends TuningModule<PipelineTuning> {
  override readonly groups: ReadonlyArray<TuningGroup<PipelineTuning>> = [
    group({
      title: 'Temporal antialiasing',
      toggle: {
        fallback: 'traa',
        key: 'antiAliasing',
        off: false,
      },
      controls: [],
    }),
    group({
      title: 'Mirror reflections',
      toggle: 'mirrorReflections',
      controls: [
        select('reflectionResolutionScale', 'Resolution', scaleOptions([0.5, 1, 2])),
        percent('mirrorReflectionStrength', 'Strength', 0, 4, 0.05),
        percent('mirrorReflectionGrazing', 'Grazing', 0, 4, 0.05),
        percent('mirrorReflectionLevel', 'Loss', 0.05, 4, 0.05, {off: {
          fallback: 1,
          off: 0,
        }}),
        percent('mirrorReflectionBlur', 'Gaussian blur', 0.05, 4, 0.05, {off: {
          fallback: 1,
          off: 0,
        }}),
        percent('mirrorReflectionRoughness', 'Roughness', 0, 4, 0.05),
      ],
    }),
    group({
      title: 'Screen-space reflections',
      toggle: 'screenSpaceReflections',
      controls: [
        select('screenSpaceReflectionResolutionScale', 'Resolution', scaleOptions([0.25, 0.5, 1])),
        percent('screenSpaceReflectionIntensity', 'Intensity', 0, 2, 0.1),
        range('screenSpaceReflectionDistance', 'Distance', 0.5, 20, 0.5, {unit: 'm'}),
        range('screenSpaceReflectionThickness', 'Thickness', 0.05, 1, 0.05, {unit: 'm'}),
      ],
    }),
    group({
      title: 'Screen-space indirect light',
      toggle: 'screenSpaceIndirectLight',
      controls: [
        select('screenSpaceIndirectLightResolutionScale', 'Resolution', scaleOptions([0.5, 0.75, 1, 1.5, 2])),
        range('screenSpaceIndirectLightIntensity', 'Intensity', 0, 16, 0.5),
        range('screenSpaceIndirectLightRadius', 'Radius', 1, 32, 1),
        range('screenSpaceIndirectLightSlices', 'Slices', 1, 4, 1, {integer: true}),
        range('screenSpaceIndirectLightSteps', 'Steps', 4, 32, 4, {integer: true}),
        range('screenSpaceIndirectLightThickness', 'Thickness', 0.1, 4, 0.1),
        range('screenSpaceIndirectLightExpFactor', 'Exp factor', 1, 4, 0.1),
        percent('screenSpaceIndirectLightBackfaceLighting', 'Backface lighting', 0.05, 1, 0.05, {off: {
          fallback: 0.5,
          off: 0,
        }}),
        range('screenSpaceIndirectLightAmbientOcclusion', 'AO intensity', 0.1, 4, 0.1, {off: {
          fallback: 1,
          off: 0,
        }}),
        toggle('screenSpaceIndirectLightTemporalFiltering', 'Temporal filtering'),
      ],
    }),
    group({
      title: 'Contact shadows',
      toggle: 'contactShadows',
      controls: [
        select('contactShadowResolutionScale', 'Resolution', scaleOptions([0.5, 0.75, 1])),
        range('contactShadowDistance', 'Distance', 0.01, 0.5, 0.01, {unit: 'm'}),
        range('contactShadowThickness', 'Thickness', 0.005, 0.1, 0.005, {unit: 'm'}),
        percent('contactShadowIntensity', 'Intensity', 0, 1, 0.05),
        range('contactShadowQuality', 'Quality', 0.1, 2, 0.1),
        toggle('contactShadowDenoise', 'Denoise'),
        range('contactShadowDenoisePasses', 'Denoise passes', 1, 4, 1, {
          integer: true,
          when: settings => settings.contactShadowDenoise,
        }),
      ],
    }),
    group({
      title: 'Finish',
      controls: [
        percent('vignette', 'Vignette', 0.05, 1, 0.05, {off: {
          fallback: 0.2,
          off: 0,
        }}),
        toggle('dither', 'Dither'),
      ],
    }),
  ]

  override readonly hint = 'Load the gallery in Heavy or Cinematic to tune the pipeline.'
  override readonly title = 'Render pipeline'

  constructor() {
    super('pipeline', Object.fromEntries(Object.entries(renderPipelineSettings).filter(([key]) => tunedSettings.some(start => key.startsWith(start)))) as PipelineTuning)
  }

  /** Only heavy graphics draw through a pipeline of passes. */
  override isShown() {
    return isHeavy
  }

  override rebuilds(key: string) {
    return structure.has(key)
  }
}

/** the render pipeline of the world tuning */
export const pipelineTuning = new PipelineTuningModule
