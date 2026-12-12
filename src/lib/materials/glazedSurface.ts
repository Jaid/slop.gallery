import {MeshStandardNodeMaterial} from 'three/webgpu'

import {studioEnvironment} from './studio.ts'

/** Softbox reflections keep the glazes readable even with the Banquet’s LED panes switched off. */
export const glazedSurface = (roughness: number, vertexColors = false) => new MeshStandardNodeMaterial({
  envMap: studioEnvironment,
  envMapIntensity: 0.48,
  roughness,
  vertexColors,
})
