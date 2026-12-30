import type {ThreeElements} from '@react-three/fiber'

import Branch from 'branch-component'
import {useEffect, useEffectEvent, useMemo} from 'react'

import {cssHex} from '#src/lib/color.ts'
import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'
import useLoadingElementTexture from '#src/lib/useLoadingElementTexture.ts'

import css from './style.module.sass'

const {canvasTextureMipmaps: mipmaps} = graphicsProfile

/** a lit surface the text is painted on, like a card */
export type ElementTextSurface = {
  color: number
  roughness: number
}
type FaceProps = {
  /** the surface’s color behind the text; without one, the face stays see-through */
  background?: string
  color: string
  /** a CSS font-family value, so a generic family like sans-serif stays unquoted and a list of fallbacks works */
  fontFamily: string
  /** the text’s size before it is fitted, in the face’s pixels */
  fontSize: number
  fontWeight: number | string
  height: number
  /** how much of the face’s width the text may take */
  maxWidth: number
  text: string
  width: number
}
type ElementTextProps = Omit<ThreeElements['mesh'], 'children'> & {
  color?: string
  fontFamily?: string
  fontSize?: number
  fontWeight?: number | string
  height: number
  /** for text without a surface */
  materialProps?: Omit<ThreeElements['meshBasicNodeMaterial'], 'map'>
  maxWidth?: number
  /** called once the text is rasterized, whether or not the mesh is visible */
  onReady?: () => void
  /** the surface behind the text: its color fills the face and the text shades like it, opaque, so it reads as painted on the surface, which it is drawn onto with a depth bias, so it can lie right on it; without one, the text floats unlit and see-through */
  surface?: ElementTextSurface
  text: string
  width: number
}
/** texels per meter of a face, which a line keeps whatever its size, so a placard’s lettering is about as sharp as the screen shows it from half a meter away */
const texelsPerMeter = 2048
/** the most texels a face spans across, beyond which a longer line gets fewer of them per meter */
const maximumTextureWidth = 4096
/** the size of the font {@link lineWidth} measures text in, in pixels */
const measuredSize = 100
let measuring: OffscreenCanvasRenderingContext2D | undefined

/** How wide {@link ElementText} sets `text` with these props before shrinking it to fit, in meters, in the font the browser has for `fontFamily` right now. */
export function lineWidth(text: string, {fontFamily = 'sans-serif', fontSize = 0.7, fontWeight = 400, height}: Pick<ElementTextProps, 'fontFamily' | 'fontSize' | 'fontWeight' | 'height'>) {
  if (!text) {
    return 0
  }
  if (!measuring) {
    const canvas = new OffscreenCanvas(1, 1)
    measuring = canvas.getContext('2d')!
  }
  measuring.font = `${fontWeight} ${measuredSize}px ${fontFamily}`
  return measuring.measureText(text).width / measuredSize * fontSize * height
}

/** One centered line of text, shrunk until it fits. */
export function Face({background, color, fontFamily, fontSize, fontWeight, height, maxWidth, text, width}: FaceProps) {
  return <div
    className={css.face} style={{
      width,
      height,
      background,
    }}
  >
    <div
      className={css.line} style={{
        maxWidth: `${maxWidth * 100}%`,
        color,
        fontFamily,
        fontSize,
        fontWeight,
      }}
    >{text}</div>
  </div>
}

/** A line of text laid out as HTML, fitted into `width` × `height` meters; until it is rasterized, it is listed as the loading item `element-text:<text>` and hidden. */
const ElementText = ({color = '#ffffff', fontFamily = 'sans-serif', fontSize = 0.7, fontWeight = 400, height, maxWidth = 0.9, materialProps, onReady, surface, text, width, ...meshProps}: ElementTextProps) => {
  const background = surface && cssHex(surface.color)
  const texture = useLoadingElementTexture(`element-text:${text}`, useMemo(() => {
    const density = Math.min(texelsPerMeter, maximumTextureWidth / width)
    const textureWidth = Math.max(1, Math.round(width * density))
    const textureHeight = Math.max(1, Math.round(height * density))
    return {
      width: textureWidth,
      height: textureHeight,
      name: `Element text: ${text}`,
      mipmaps,
      retain: false,
      render: () => <Face background={background} color={color} fontFamily={fontFamily} fontSize={Math.max(12, Math.floor(textureHeight * fontSize))} fontWeight={fontWeight} height={textureHeight} maxWidth={maxWidth} text={text} width={textureWidth} />,
    }
  }, [background, color, fontFamily, fontSize, fontWeight, height, maxWidth, text, width]))
  const ready = useEffectEvent(() => onReady?.())
  useEffect(() => {
    if (texture) {
      ready()
    }
  }, [texture])
  return <mesh {...meshProps} visible={Boolean(texture) && meshProps.visible !== false}>
    <planeGeometry args={[width, height]} />
    <Branch if={surface} else={<meshBasicNodeMaterial key={texture?.uuid ?? 'pending'} {...materialProps} depthWrite={false} map={texture} toneMapped={false} transparent />}><meshStandardNodeMaterial key={texture?.uuid ?? 'pending'} map={texture} polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-1} roughness={surface?.roughness} /></Branch>
  </mesh>
}
export default ElementText
