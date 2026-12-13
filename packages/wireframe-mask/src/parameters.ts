/** one of the wireframe’s knobs, with what a control for it needs */
export type WireframeParameter = {
  /** what it changes, lowercase */
  description: string
  /** the name the options give it */
  key: string
  label: string
  max: number
  min: number
  step: number
  /** its default */
  value: number
}

/**
 * The wireframe’s knobs with their defaults, in the order the WebAssembly module reads them (`Options` in `crate/src/wireframe.rs`).
 * Every length is given in pixels of a picture 1024 pixels along its longer side and scales with the picture, so a mask looks the same at any size, only finer.
 */
export const wireframeParameters = [
  {
    key: 'spacing',
    label: 'Spacing',
    description: 'the shortest edge of the mesh, in pixels at 1024',
    min: 3,
    max: 24,
    step: 0.5,
    value: 9,
  },
  {
    key: 'range',
    label: 'Range',
    description: 'how many times longer the edges grow where the picture is plain',
    min: 1,
    max: 12,
    step: 0.5,
    value: 5,
  },
  {
    key: 'focus',
    label: 'Focus',
    description: 'how sharply the fine mesh gathers on detail',
    min: 0.2,
    max: 3,
    step: 0.05,
    value: 1,
  },
  {
    key: 'relax',
    label: 'Relax',
    description: 'Lloyd iterations evening out the triangles',
    min: 0,
    max: 40,
    step: 1,
    value: 10,
  },
  {
    key: 'trace',
    label: 'Trace',
    description: 'how far apart the vertices traced along edges are, in pixels at 1024, 0 for none',
    min: 0,
    max: 24,
    step: 0.5,
    value: 9,
  },
  {
    key: 'width',
    label: 'Width',
    description: 'the width of the lines, in pixels at 1024',
    min: 0.4,
    max: 4,
    step: 0.1,
    value: 1.5,
  },
  {
    key: 'vertices',
    label: 'Vertices',
    description: 'the radius of the vertices’ dots, in pixels at 1024, 0 for none',
    min: 0,
    max: 4,
    step: 0.1,
    value: 1.8,
  },
  {
    key: 'mesh',
    label: 'Mesh',
    description: 'the brightness of lines away from edges',
    min: 0,
    max: 1,
    step: 0.05,
    value: 0.45,
  },
] as const satisfies ReadonlyArray<WireframeParameter>

export type WireframeParameterKey = typeof wireframeParameters[number]['key']

/** values for some of the wireframe’s parameters, the rest taking their defaults */
export type WireframeOptions = Partial<Record<WireframeParameterKey, number>>

/** every parameter’s default, by its key */
export const wireframeDefaults = Object.fromEntries(wireframeParameters.map(({key, value}) => [key, value])) as Record<WireframeParameterKey, number>

/** The options as the module reads them, each from `options` or its default. */
export function encodeOptions(options: WireframeOptions = {}) {
  return Float32Array.from(wireframeParameters, ({key, value}) => options[key] ?? value)
}
