import type {CanvasSize} from '../types.ts'
import type {CanvasTextureOptions} from './types.ts'

import {LinearFilter, LinearMipmapLinearFilter, NoColorSpace, SRGBColorSpace, Texture} from 'three/webgpu'

/** Owns its external image until disposal, for further uploads, or without `retain` until its first upload. */
export default function textureFromImage(image: HTMLCanvasElement, release: () => void, {color = true, mipmaps = true, anisotropy = 16, name = '', retain = true}: CanvasTextureOptions) {
  const texture = new Texture<CanvasSize>(image)
  texture.name = name
  texture.colorSpace = color ? SRGBColorSpace : NoColorSpace
  texture.flipY = true
  texture.premultiplyAlpha = false
  texture.generateMipmaps = mipmaps
  texture.magFilter = LinearFilter
  texture.minFilter = mipmaps ? LinearMipmapLinearFilter : LinearFilter
  texture.anisotropy = mipmaps ? anisotropy : 1
  if (!retain) {
    releaseUploaded(texture, release)
  }
  const dispose = () => {
    texture.removeEventListener('dispose', dispose)
    release()
  }
  texture.addEventListener('dispose', dispose)
  texture.needsUpdate = true
  return texture
}

/** Releases the texture’s image as soon as a renderer uploaded it, leaving its size in its place, which renderers and materials go by. */
function releaseUploaded(texture: Texture<CanvasSize>, release: () => void) {
  const {width, height} = texture.image
  // Renderers call it once they copied the image, which later changes to it no longer reach, and made its mipmaps.
  texture.onUpdate = () => {
    texture.image = {
      width,
      height,
    }
    // Whatever asks for another upload keeps what the texture shows on the same renderer, instead of failing on an image without pixels.
    texture.source.dataReady = false
    release()
    texture.onUpdate = () => {
      texture.onUpdate = null
      console.warn(`The canvas texture “${texture.name}” was asked for again after its canvas was released, so another renderer shows it blank. Retain the canvas of a texture that is redrawn or shared between renderers.`)
    }
  }
}
