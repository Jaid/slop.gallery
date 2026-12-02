import type {CanvasMaterialId} from './canvasMaterialIds.ts'

/** a field of a canvas material that each work on it may set for itself, within a range: its shader reads the field as a uniform, so works with differing values share one pipeline, and the field holds the value of every work that sets none */
export type ShaderParameter = {
  /** what it changes, for the tools that set it */
  description: string
  max: number
  min: number
}
/** the shader parameters of a canvas material, by the name of their fields */
export type ShaderParameters = Readonly<Record<string, ShaderParameter>>
/** the values a work sets for shader parameters of its canvas material, by name; the material’s fields hold the others */
export type CanvasParameters = Readonly<Record<string, number>>

const none: ShaderParameters = {}

/** the shader parameters of every canvas material that has any, apart from their classes, so the tools know them without loading a shader; each class holds its own */
export const shaderParameters = {
  azulejo: {
    scale: {
      description: 'how large its tiles are against the 14 cm they were made at, their grout and rounded edges along',
      min: 0.4,
      max: 2.5,
    },
  },
} as const satisfies Partial<Record<CanvasMaterialId, ShaderParameters>>

/** The shader parameters of the canvas material, none for most. */
export const shaderParametersOf = (id: CanvasMaterialId): ShaderParameters => (shaderParameters as Partial<Record<CanvasMaterialId, ShaderParameters>>)[id] ?? none

/** The shader parameters of every canvas material that has any, as a sentence for a tool’s description, like `azulejo: scale (how large …, 0.4–2.5)`. */
export const shaderParameterNames = () => Object.entries(shaderParameters).map(([id, parameters]) => `${id}: ${Object.entries(parameters as ShaderParameters).map(([name, {description, min, max}]) => `${name} (${description}, ${min}–${max})`).join(', ')}`).join('; ')

/** The values `input` sets for shader parameters of the canvas material, which must be an object of numbers within their ranges by the names of the material’s shader parameters. Throws, telling what the material has, for anything else. */
export function readCanvasParameters(id: CanvasMaterialId, input: unknown): CanvasParameters {
  const parameters = shaderParametersOf(id)
  const names = Object.entries(parameters).map(([name, {min, max}]) => `${name} (${min}–${max})`)
  const offer = names.length ? `${id} has ${names.join(', ')}` : `${id} has none`
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw new TypeError(`The shader parameters must be an object of numbers by name; ${offer}.`)
  }
  for (const [name, value] of Object.entries(input)) {
    if (!Object.hasOwn(parameters, name)) {
      throw new TypeError(`There is no shader parameter “${name}”; ${offer}.`)
    }
    const {min, max} = parameters[name]
    if (typeof value !== 'number' || !(value >= min && value <= max)) {
      throw new RangeError(`The shader parameter ${name} of ${id} must be a number from ${min} to ${max}.`)
    }
  }
  return {...input as CanvasParameters}
}
