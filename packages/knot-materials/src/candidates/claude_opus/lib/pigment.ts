import hsl from 'okhsl'
import {vec3} from 'three/tsl'
import {Color} from 'three/webgpu'

/** A constant OkHSL color as a linear-light `vec3`, which unlike `color()` can be mixed with any other radiance. */
export const pigment = (hue: number, saturation: number, lightness: number) => {
  const {r, g, b} = new Color(hsl.integer(hue, saturation, lightness))
  return vec3(r, g, b)
}
