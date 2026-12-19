import type Fusion from '#src/lib/gallery/fusion/Fusion.ts'
import type {FusionResult} from '#src/lib/gallery/fusion/Fusion.ts'
import type {GalleryRenderer} from '#src/lib/rendering/GalleryRenderer.ts'
import type {BufferGeometry, Material, NodeMaterial, Texture} from 'three/webgpu'

import {Group, Mesh, MeshBasicNodeMaterial, PlaneGeometry} from 'three/webgpu'

import {canvasMaterials} from '#src/canvas_materials/index.ts'
import {portraitFrame} from '#src/frames/index.ts'
import {frameSample} from '#src/frames/lib/frameGeometry.ts'
import {isImage} from '#src/lib/gallery/fusion/FusionRecipe.ts'
import {spareCanvasMaterial} from '#src/lib/gallery/preparation/canvasMaterial.ts'

/** the image of an artwork as decoded into the texture the artworks share, held until the portal closes, once it is */
type ArtworkTexture = (source: Blob | string) => Texture | undefined

/**
 * The work a fusion’s result flips out as, drawn ahead in the portal’s middle at a scale of 0, so it covers no pixel, in every pass of the frame scene, as `Portrait` draws it, from the moment the portal starts to brew, so the intro doesn’t pay for it:
 * - the frame the result will wear, which the director rolls as the portal opens, on one triangle per material in the frame’s vertex layout (`frameSample`), and the hung portrait’s image on the canvas material the result’s image will be on, so their pipelines compile early on;
 * - once the result is in, the result itself: its image on that material, with the maps it came with, at its size, in its exact moulding, which uploads all of them and builds the material’s node graphs, while the canvas material makes whatever it makes of the image and its maps, like the impasto’s knife strokes, the bulbs of a light map or the ghosts of a ghost map.
 *
 * Once all of that draws in every pass that drew it, it tells the fusion (`Fusion.rehearsed`), whose portal brews on until then, so the result never flips out bare, flat or framed by nothing, and the work it flips out as takes over the image’s material as it is, with nothing left to build. As the result flips out, or the fusion fails, it stops drawing.
 */
export default class ResultRehearsal {
  readonly root = new Group
  /** the hung portrait’s image on the canvas material the result’s image will be on */
  private canvas?: Mesh<PlaneGeometry, NodeMaterial>
  /** the materials of the frame the result will wear */
  private frame?: Mesh<BufferGeometry, Array<Material>>
  private readonly fusion: Fusion
  /** the result’s image as its work will show it */
  private image?: Mesh<PlaneGeometry, NodeMaterial>
  /** the result’s exact moulding, whose geometry the work takes over or the fusion releases */
  private moulding?: Mesh
  private readonly renderer?: GalleryRenderer
  private retired = false
  /** whether the canvas material made everything it makes of the result’s image and maps */
  private settled = false
  private readonly texture: ArtworkTexture
  /** whether it told the fusion that the result draws */
  private told = false
  /** stops watching what it drew, see `GalleryRenderer.watch` */
  private readonly unwatch: Array<() => void> = []
  /** what it drew of the result, which the renderer tells once it draws */
  private readonly watched: Array<Mesh> = []
  /** takes the material of the result’s image back while its work didn’t take it over, see `spareCanvasMaterial` */
  private withdraw?: () => NodeMaterial | undefined

  /**
   * @param texture the image of an artwork as decoded, once it is
   * @param renderer tells once what it drew draws; without one, the result counts as drawn once its canvas material settled
   */
  constructor(fusion: Fusion, texture: ArtworkTexture, renderer?: GalleryRenderer) {
    this.fusion = fusion
    this.texture = texture
    this.renderer = renderer
    this.root.name = 'fusion-result-rehearsal'
    this.root.position.fromArray(fusion.frame.center)
    this.root.scale.setScalar(0)
  }

  dispose() {
    this.retire()
    this.frame?.geometry.dispose()
    this.canvas?.geometry.dispose()
    this.canvas?.material.dispose()
    if (this.image) {
      this.image.geometry.dispose()
      // A canvas material’s the work took over is the work’s to dispose.
      const untaken = this.withdraw ? this.withdraw() : this.image.material
      untaken?.dispose()
    }
  }

  /** Draws what the fusion needs drawn `elapsed` seconds into it, and tells it once its result draws. */
  update(elapsed: number) {
    const {fusion} = this
    if (this.retired) {
      return
    }
    if (fusion.closed || fusion.emergedAt !== undefined || fusion.outcome && fusion.outcome.kind !== 'success') {
      this.retire()
      return
    }
    if (elapsed < fusion.timing.intro) {
      return
    }
    // One new part a frame, as each builds its node graphs in the frame it first draws, which a result that came in at once, like a local one, would otherwise add up on the landing beat.
    if (!this.frame) {
      this.frame = this.rehearseFrame()
      return
    }
    const {result} = fusion
    // The result’s own image compiles the same pipelines, once it is in.
    if (!this.canvas && !this.image) {
      this.canvas = this.rehearseCanvas()
      if (this.canvas) {
        return
      }
    }
    if (!result) {
      return
    }
    if (!this.moulding && fusion.resultMoulding) {
      this.moulding = this.draw(new Mesh(fusion.resultMoulding, portraitFrame(fusion.resultFrame).materials), 'fusion-result-moulding')
      this.moulding.receiveShadow = true
      this.watch(this.moulding)
      return
    }
    if (!this.image) {
      this.image = this.rehearseResult(result)
      return
    }
    if (this.told || !this.settled || this.watched.some(mesh => this.renderer && !this.renderer.compiled(mesh))) {
      return
    }
    this.told = true
    fusion.rehearsed()
  }

  /** Puts `mesh` into its root, drawn whatever the frustum holds, as it covers no pixel, casting shadows as a work does. */
  private draw<Drawn extends Mesh>(mesh: Drawn, name: string) {
    mesh.name = name
    mesh.castShadow = true
    mesh.frustumCulled = false
    this.root.add(mesh)
    return mesh
  }

  /** The hung portrait’s image on the canvas material the result’s image will be on, if any, once the image is decoded: every image on a canvas material shares its pipelines, unless the material measures something by the size of the work, which the result may not share. */
  private rehearseCanvas() {
    const {resultCanvasMaterial: kind, spec} = this.fusion
    const look = spec.looks.at(0)
    const texture = kind && look && isImage(look) ? this.texture(look.source) : undefined
    if (!kind || !texture) {
      return
    }
    const {width, height} = spec.work
    return this.draw(new Mesh(new PlaneGeometry(width, height), canvasMaterials[kind].createMaterial(texture, {
      width,
      height,
    })), 'fusion-canvas-rehearsal')
  }

  /** The materials of the frame the result will wear, hung, on one triangle each. */
  private rehearseFrame() {
    const frame = portraitFrame(this.fusion.resultFrame)
    const mesh = this.draw(new Mesh(frameSample(frame.materials.length), frame.materials), 'fusion-frame-rehearsal')
    mesh.receiveShadow = true
    return mesh
  }

  /** The result’s image as its work will show it hung, once the image is decoded: on the canvas material it will be on, with the maps it came with, kept for its work to take over, or flat. It watches it from when the canvas material made everything of them, so the textures that brought in count as drawn too. */
  private rehearseResult({height, maps, source, width}: FusionResult) {
    const map = this.texture(source)
    if (!map) {
      return
    }
    const {resultCanvasMaterial: kind, resultCanvasParameters: parameters} = this.fusion
    const material = kind ? canvasMaterials[kind].createMaterial(map, {
      width,
      height,
    }, parameters, maps) : new MeshBasicNodeMaterial({
      map,
      toneMapped: false,
    })
    const image = this.draw(new Mesh(new PlaneGeometry(width, height), material), 'fusion-result-image')
    if (!kind) {
      this.settled = true
      this.watch(image)
      return image
    }
    this.withdraw = spareCanvasMaterial({
      kind,
      map,
      width,
      height,
      parameters,
      maps,
    }, material)
    canvasMaterials[kind].settled(material).then(() => {
      if (this.retired) {
        return
      }
      this.settled = true
      this.watch(image)
    }).catch(reportError)
    return image
  }

  /** Stops drawing anything, as the result is out or won’t be, and watching it. */
  private retire() {
    this.retired = true
    this.root.clear()
    for (const stop of this.unwatch.splice(0)) {
      stop()
    }
  }

  /** Has the renderer tell from now on once `mesh` draws. */
  private watch(mesh: Mesh) {
    this.watched.push(mesh)
    if (this.renderer) {
      this.unwatch.push(this.renderer.watch(mesh))
    }
  }
}
