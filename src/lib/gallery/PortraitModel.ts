import type {ArtworkTexture} from '../loadArtworkTexture.ts'
import type {StudioSubjectSize} from '../rendering/studio/studioFraming.ts'
import type {Portrait} from './types.ts'
import type {Material} from 'three/webgpu'

import hsl from 'okhsl'
import {Box3, Group, Mesh, MeshBasicNodeMaterial, PlaneGeometry, Vector3} from 'three/webgpu'

import {canvasMaterials} from '#src/canvas_materials/index.ts'
import {portraitFrame} from '#src/frames/index.ts'

import loadArtworkTexture from '../loadArtworkTexture.ts'
import {graphicsProfile} from '../rendering/graphicsMode.ts'
import {artworkPlaceholders} from '../useArtworkTexture.ts'

/** what of a work its model shows */
export type PortraitModelSubject = Pick<Portrait, 'canvasMaterial' | 'canvasParameters' | 'frame' | 'height' | 'maps' | 'source' | 'width'>
/** what loads an artwork into a texture of the caller’s own, like {@link loadArtworkTexture} */
export type ArtworkLoader = (source: Portrait['source']) => Promise<ArtworkTexture>

/**
 * A work as an object of its own apart from the world, for a renderer other than the world’s to show: its image in its frame, the two meshes a hung work is made of, around the middle of all they reach, which lies at {@link object}’s origin, facing +z.
 *
 * The frame’s materials are the ones every work in that frame shares. The image is a texture of its own, decoded anew, as the world’s lets go of its pixels once they are on the world’s device, so disposing the model frees it on that other renderer’s device without taking the world’s away, and so is the material of the work’s canvas material, if it has one.
 */
export default class PortraitModel {
  /** resolves once the image shows, or its placeholder for good where the artwork can’t be loaded */
  readonly loaded: Promise<void>
  /** the framed work, its middle at the origin */
  readonly object = new Group
  /** the box around the origin that holds all of the framed work, as far as its frame really reaches, ornaments included */
  readonly size: StudioSubjectSize
  private disposed = false
  private readonly image: Mesh<PlaneGeometry, Material>
  private readonly moulding: Mesh
  private texture: ArtworkTexture | undefined

  /**
   * @param load loads the artwork’s texture, which the model disposes
   */
  constructor({canvasMaterial, canvasParameters, frame: frameId, height, maps, source, width}: PortraitModelSubject, load: ArtworkLoader = loadArtworkTexture) {
    const frame = portraitFrame(frameId)
    this.moulding = new Mesh(frame.createGeometry(width, height, graphicsProfile.frameTriangles), frame.materials)
    this.moulding.name = 'portrait-frame'
    // Unlit, like in the world, where the image shows as it is whatever light falls on its frame.
    this.image = new Mesh(new PlaneGeometry(width, height), new MeshBasicNodeMaterial({color: artworkPlaceholders.loading}))
    this.image.name = 'portrait-image'
    this.image.position.z = frame.imageDepth
    // What the frame names as its reach and its front says where its moulding ends, which ornaments can stand out of, so the geometry itself tells how far the framed work reaches.
    const {geometry} = this.moulding
    if (!geometry.boundingBox) {
      geometry.computeBoundingBox()
    }
    const bounds = new Box3
    bounds.copy(geometry.boundingBox!)
    bounds.expandByPoint(new Vector3(-width / 2, -height / 2, frame.imageDepth))
    bounds.expandByPoint(new Vector3(width / 2, height / 2, frame.imageDepth))
    const extent = bounds.getSize(new Vector3)
    const work = new Group
    work.add(this.moulding, this.image)
    bounds.getCenter(work.position).negate()
    this.object.name = 'portrait-model'
    this.object.add(work)
    this.size = {
      width: extent.x,
      height: extent.y,
      depth: extent.z,
    }
    const placeholder = this.image.material as MeshBasicNodeMaterial
    this.loaded = load(source).then(texture => {
      if (this.disposed) {
        texture.dispose()
        return
      }
      this.texture = texture
      if (canvasMaterial) {
        placeholder.dispose()
        this.image.material = canvasMaterials[canvasMaterial].createMaterial(texture, {
          width,
          height,
        }, canvasParameters, maps)
        return
      }
      placeholder.map = texture
      placeholder.color.set(hsl.integer(0, 0, 100))
      placeholder.needsUpdate = true
    }, () => {
      placeholder.color.set(artworkPlaceholders.failed)
    })
  }

  /** Frees the frame’s geometry and the image, on every renderer that showed them. The frame’s materials stay, as every work in that frame shares them. */
  dispose() {
    if (this.disposed) {
      return
    }
    this.disposed = true
    this.object.clear()
    this.moulding.geometry.dispose()
    this.image.geometry.dispose()
    this.image.material.dispose()
    this.texture?.dispose()
  }
}
