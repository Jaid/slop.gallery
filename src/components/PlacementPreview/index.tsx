import type {Portrait} from '#src/lib/gallery.ts'
import type {PlacardSide} from '#src/lib/gallery/portraitLabel.ts'

import {useFrame} from '@react-three/fiber'
import Branch from 'branch-component'
import useDisposable from 'disposable-lifetime/react'
import {useLayoutEffect, useMemo, useState} from 'react'

import PortraitLabel, {previewLift, previewPlacardSize} from '#component/PortraitLabel'
import {portraitFrame} from '#src/frames/index.ts'
import {useGallery} from '#src/lib/gallery.ts'
import {placardMiddle} from '#src/lib/gallery/PlacardRoll.ts'
import portraitLabel, {portraitLabelLayout} from '#src/lib/gallery/portraitLabel.ts'
import useArtworkTexture from '#src/lib/useArtworkTexture.ts'
import {xrayEngine} from '#src/lib/xray/index.ts'
import world from '#src/worlds/current.ts'

import PreviewVisual, {previewColors, previewOpacity} from './PreviewVisual.ts'

/** Keep the last preview in the hidden ghost while the work remains, so rehanging it doesn’t remount six meshes, rasterize its lettering and upload its mask again. */
export default function PlacementPreview() {
  const [last, setLast] = useState<Pick<Portrait, 'id' | 'source'>>()
  const held = useGallery(s => s.held)
  const portrait = useGallery(s => (held ? s.portraits.find(work => work.id === held) : last && s.portraits.find(work => work.id === last.id && work.source === last.source)))
  if (portrait?.id !== last?.id || portrait?.source !== last?.source) {
    setLast(portrait && {
      id: portrait.id,
      source: portrait.source,
    })
  }
  // A spot that would take the work shows green even out of reach, only faded.
  const fits = useGallery(s => s.placement?.fits === true)
  const inReach = useGallery(s => s.placement?.inReach === true)
  // The placard previews on the side it would hang, which flips when only the placard blocks a spot, and not at all for a work that never gets one.
  const placard = useGallery(s => s.placement?.placard ?? 'below')
  const gap = useGallery(s => world.placement.placardGap(s.placement?.wallId))
  return portrait && <PreviewParts key={portrait.id} active={Boolean(held)} fits={fits} gap={gap} inReach={inReach} placard={placard} portrait={portrait} />
}

/** Where a work would hang. These meshes only show under the aim, together, never a few at a time through the room streamer. */
export function PreviewParts({active, fits = false, gap, inReach = true, placard = 'below', portrait: {creator, frame: frameId, height, pending, source, title, width, year}, prepared = false}: {
  active?: boolean
  fits?: boolean
  gap?: number
  inReach?: boolean
  placard?: PlacardSide
  portrait: Pick<Portrait, 'creator' | 'frame' | 'height' | 'pending' | 'source' | 'title' | 'width' | 'year'>
  /** whether a preparation draws it, whose X-ray is made only as far as that costs nothing, see `XrayEngine.prepare` */
  prepared?: boolean
}) {
  const frame = portraitFrame(frameId)
  const {texture} = useArtworkTexture(source)
  const above = placard === 'above'
  const {width: labelWidth, height: labelHeight} = previewPlacardSize({
    creator,
    pending,
    reach: frame.reach,
    title,
    width,
    year,
  })
  const label = portraitLabelLayout(height, frame.reach, above, labelHeight, gap)
  const visual = useDisposable(useMemo(() => {
    const work = texture && {
      artwork: texture,
      source,
    }
    return new PreviewVisual(width, height, frame.reach, work && (prepared ? xrayEngine.prepare(work) : xrayEngine.node(work)), {
      width: labelWidth,
      height: labelHeight,
    }, xrayEngine.look)
  }, [frame, height, labelHeight, labelWidth, prepared, source, texture, width]))
  useLayoutEffect(() => {
    if (!active) {
      visual.reset()
    }
  }, [active, visual])
  useFrame((_, delta) => {
    if (!active) {
      return
    }
    const {placement} = useGallery.getState()
    visual.update(placement?.fits === true, delta, placement?.inReach === true)
  })
  return <>
    <mesh frustumCulled={false} name='placement-image' position={[0, 0, frame.imageDepth + 0.01]}>
      <planeGeometry args={[width, height]} />
      <primitive attach='material' object={visual.imageMaterial} />
    </mesh>
    <mesh frustumCulled={false} name='placement-border' position={[0, 0, frame.front + 0.01]}>
      <primitive attach='geometry' object={visual.border} />
      <primitive attach='material' object={visual.borderMaterial} />
    </mesh>
    <Branch if={placard !== 'none'}>
      <PortraitLabel
        above={above} creator={creator} gap={gap} height={height} pending={pending} preview={{
          color: fits ? previewColors.valid : previewColors.invalid,
          opacity: previewOpacity(inReach),
        }} reach={frame.reach} title={title} width={width} year={year}
      />
      <mesh frustumCulled={false} name='placement-label-border' position={[0, label.y, placardMiddle + previewLift + portraitLabel.depth / 2 + 0.003]}>
        <primitive attach='geometry' object={visual.labelBorder} />
        <primitive attach='material' object={visual.labelBorderMaterial} />
      </mesh>
    </Branch>
  </>
}
