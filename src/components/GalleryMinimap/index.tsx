import type {MinimapProps} from '#src/worlds/base/World.ts'

import {useEffect, useRef} from 'react'

import {minimapPortrait, minimapRooms, minimapViewBox, positionFloor} from '#src/lib/gallery/minimap.ts'
import {playerTransform} from '#src/lib/minimapPlayer.ts'
import {mapFloorTitles} from '#src/worlds/base/World.ts'

import css from './style.module.sass'

export default function GalleryMinimap({floor, portraits, pose, room: current}: MinimapProps) {
  const player = useRef<SVGPathElement>(null)
  const markers = useRef(new Map<string, SVGRectElement>)
  useEffect(() => {
    // Read the live camera and rigid bodies without rerendering the menu every frame.
    const attribute = (element: SVGElement, name: string, value: string) => {
      if (element.getAttribute(name) !== value) {
        element.setAttribute(name, value)
      }
    }
    let frame: number
    const update = () => {
      if (player.current) {
        attribute(player.current, 'transform', playerTransform(pose))
        attribute(player.current, 'display', positionFloor(current, pose.position) === floor ? 'inline' : 'none')
      }
      for (const portrait of portraits) {
        const element = markers.current.get(portrait.id)
        if (!element) {
          continue
        }
        const marker = minimapPortrait(portrait)
        attribute(element, 'transform', `translate(${marker.center[0]} ${marker.center[1]}) rotate(${marker.angle})`)
        attribute(element, 'display', !portrait.reserved && marker.floor === floor ? 'inline' : 'none')
      }
      frame = requestAnimationFrame(update)
    }
    update()
    return () => cancelAnimationFrame(frame)
  }, [current, floor, portraits, pose])
  return <svg className={css.container} aria-label={`${mapFloorTitles[floor]} gallery minimap`} role='img' viewBox={minimapViewBox}>
    {/* Each room’s drawings on this floor as they are, placed at the room’s origin, as opaque as the world draws it. */}
    {minimapRooms.filter(room => room.floor === floor).map(room => <g key={room.id} dangerouslySetInnerHTML={{__html: room.markup}} data-room={room.id} opacity={room.opacity(current)} transform={room.transform} />)}
    <g className={css.portraits}>{portraits.map(portrait => {
      const marker = minimapPortrait(portrait)
      return <rect
        key={portrait.id} data-portrait={portrait.id} data-tone={marker.tone} display={!portrait.reserved && marker.floor === floor ? 'inline' : 'none'} height={marker.thickness} transform={`translate(${marker.center[0]} ${marker.center[1]}) rotate(${marker.angle})`} width={marker.width} x={-marker.width / 2} y={-marker.thickness / 2} ref={element => {
          if (element) {
            markers.current.set(portrait.id, element)
          } else {
            markers.current.delete(portrait.id)
          }
        }}
      />
    })}</g>
    <path className={css.player} aria-label='Your position' d='M 0 -2.4 L 1.35 1.5 L 0 0.85 L -1.35 1.5 Z' display={positionFloor(current, pose.position) === floor ? 'inline' : 'none'} transform={playerTransform(pose)} ref={player} />
  </svg>
}
