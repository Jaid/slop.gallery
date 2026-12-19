import type {CanvasMaterialId} from '#src/canvas_materials/index.ts'
import type {CanvasSize} from '#src/canvas_materials/lib/canvasSurface.ts'
import type {ImageMaps} from '#src/canvas_materials/lib/imageMaps.ts'
import type {CanvasParameters} from '#src/canvas_materials/lib/shaderParameters.ts'
import type {ThreeElements} from '@react-three/fiber'
import type {Texture} from 'three/webgpu'

import {useFrame} from '@react-three/fiber'
import useDisposable from 'disposable-lifetime/react'
import hsl from 'okhsl'
import {useLayoutEffect, useMemo, useRef} from 'react'

import {canvasMaterials} from '#src/canvas_materials/index.ts'
import {takeCanvasMaterial} from '#src/lib/gallery/preparation/canvasMaterial.ts'
import {startLoading} from '#src/lib/loadingItems.ts'
import useArtworkTexture, {artworkPlaceholders} from '#src/lib/useArtworkTexture.ts'

/** The image of an artwork, flat and unlit, or on the canvas material named once the image has loaded, with the work’s values for its shader parameters and the maps its image came with, its features as large in meters as the whole image spans `size`. A transparent one always shows flat. */
export default function DynamicImageMaterial({canvasMaterial, canvasParameters, maps, size, source, ...props}: Omit<ThreeElements['meshBasicNodeMaterial'], 'map'> & {
  canvasMaterial?: CanvasMaterialId
  canvasParameters?: CanvasParameters
  maps?: ImageMaps
  size: CanvasSize
  source?: Blob | string | null
}) {
  const {texture, failed} = useArtworkTexture(source)
  if (texture && canvasMaterial && !props.transparent) {
    return <CanvasImageMaterial {...size} kind={canvasMaterial} maps={maps} parameters={canvasParameters} texture={texture} />
  }
  // Switching between opaque and transparent needs a fresh material, so the transparency is part of the key.
  return <meshBasicNodeMaterial key={`${texture?.uuid ?? 'loading'}-${String(props.transparent)}`} {...props} color={texture ? hsl.integer(0, 0, 100) : (failed ? artworkPlaceholders.failed : artworkPlaceholders.loading)} map={texture} />
}

/** The image on a material of its own of the canvas material, which goes with the image: the one drawn ahead for it, if any, like by the portal its work flips out of as a fusion’s result, otherwise a new one. */
function CanvasImageMaterial({height, kind, maps, parameters, texture, visible, width}: CanvasSize & {
  kind: CanvasMaterialId
  maps?: ImageMaps
  parameters?: CanvasParameters
  texture: Texture
}) {
  const visibleHeight = visible?.height ?? height
  const visibleWidth = visible?.width ?? width
  const material = useDisposable(useMemo(() => {
    // Materials drawn ahead show the whole image.
    const whole = visibleWidth === width && visibleHeight === height
    const drawn = whole ? takeCanvasMaterial({
      kind,
      map: texture,
      width,
      height,
      parameters,
      maps,
    }) : undefined
    return drawn ?? canvasMaterials[kind].createMaterial(texture, {
      width,
      height,
      visible: {
        width: visibleWidth,
        height: visibleHeight,
      },
    }, parameters, maps)
  }, [kind, texture, width, height, visibleWidth, visibleHeight, parameters, maps]))
  // Its pipeline only counts as loading once a frame tries to draw it, and the image is no longer loading by then, so the material counts as loading itself until that frame is over and captures don’t catch the frame empty.
  const loading = useRef<{
    frames: number
    loaded: () => void
  }>(undefined)
  useLayoutEffect(() => {
    const loaded = startLoading(`canvas-material:${kind}`)
    loading.current = {
      frames: 0,
      loaded,
    }
    return loaded
  }, [kind, material])
  useFrame(() => {
    const current = loading.current
    // Frame callbacks run before the frame draws, so the second one comes after the first frame that drew it.
    if (current && ++current.frames >= 2) {
      current.loaded()
      loading.current = undefined
    }
  })
  return <primitive attach='material' object={material} />
}
