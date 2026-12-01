import type {meridianStations} from '../../lib/meridian.ts'
import type {ReactCanvasTextureRecipe} from 'canvas-textures/react'

import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {lightIndoors} from '#src/lib/materials/lights/index.ts'
import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'
import useLoadingCanvasTexture from '#src/lib/useLoadingCanvasTexture.ts'

import {meridian} from '../../lib/meridian.ts'

type Station = typeof meridianStations[number]
const width = 864
const height = 172

/** Enamel station tablets, with the same numbered bay axis as the pavement. */
export default function MeridianSign({station}: {station: Station}) {
  const recipe = useMemo((): ReactCanvasTextureRecipe<undefined> => ({
    width,
    height,
    name: `Meridian tablet ${station.bay.number}`,
    resolution: graphicsProfile.canvasTextureResolution,
    mipmaps: graphicsProfile.canvasTextureMipmaps,
    prepare: async () => {},
    draw(context) {
      context.fillStyle = '#172d33'
      context.fillRect(0, 0, width, height)
      context.lineWidth = 3
      context.strokeStyle = '#b99860'
      context.strokeRect(7, 7, width - 14, height - 14)
      context.lineWidth = 1.5
      context.strokeRect(13, 13, width - 26, height - 26)
      for (const x of [25, width - 25]) {
        for (const y of [25, height - 25]) {
          context.beginPath()
          context.arc(x, y, 3.5, 0, Math.PI * 2)
          context.fillStyle = '#e2c89b'
          context.fill()
        }
      }
      context.beginPath()
      context.moveTo(163, 28)
      context.lineTo(163, height - 28)
      context.stroke()
      context.textAlign = 'center'
      context.textBaseline = 'middle'
      context.fillStyle = '#e7ca92'
      context.font = '52px Georgia, serif'
      context.fillText(String(station.bay.number).padStart(2, '0'), 89, 72)
      context.font = '600 19px system-ui, sans-serif'
      context.letterSpacing = '3px'
      context.fillText('BAY', 89, 122)
      context.textAlign = 'left'
      context.font = '600 23px system-ui, sans-serif'
      context.fillText(station.title.toUpperCase(), 196, 46)
      context.font = '500 46px Georgia, serif'
      context.letterSpacing = '1px'
      context.fillStyle = '#f1ead6'
      context.fillText(station.legend, 196, 105)
      context.textAlign = 'right'
      context.font = '500 17px system-ui, sans-serif'
      context.fillStyle = '#b9c9b9'
      context.fillText(station.note.toUpperCase(), width - 30, 134)
    },
  }), [station])
  const texture = useLoadingCanvasTexture(`meridian-tablet:${station.bay.number}`, recipe)
  const material = useDisposable(useMemo(() => lightIndoors(new MeshStandardNodeMaterial({
    map: texture,
    envMapIntensity: 0.19,
    roughness: 0.64,
  })), [texture]))
  return <mesh material={material} name={`meridian-tablet-${station.bay.number}`} position={[meridian.x - meridian.radius + 0.01, meridian.floorY + 2.533, station.bay.z]} rotation={[0, Math.PI / 2, 0]} visible={Boolean(texture)}>
    <planeGeometry args={[1.97, 1.97 * height / width]} />
  </mesh>
}
