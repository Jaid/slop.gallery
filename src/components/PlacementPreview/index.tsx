import type {Portrait} from '#src/lib/gallery.ts'

import {useFrame} from '@react-three/fiber'
import Branch from 'branch-component'
import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

import PortraitLabel, {previewLift, previewPlacardSize} from '#component/PortraitLabel'
import {portraitFrame} from '#src/frames/index.ts'
import artworkWireframeNode from '#src/lib/artworkWireframes.ts'
import {useGallery} from '#src/lib/gallery.ts'
import {placardMiddle} from '#src/lib/gallery/PlacardRoll.ts'
import portraitLabel, {portraitLabelLayout} from '#src/lib/gallery/portraitLabel.ts'
import useArtworkTexture from '#src/lib/useArtworkTexture.ts'
import world from '#src/worlds/current.ts'

import PreviewVisual, {previewColors, previewOpacity} from './PreviewVisual.ts'

/** Where the work the player holds would hang, just in front of the image and front of its frame. */
export default function PlacementPreview({portrait: {creator, frame: frameId, height, pending, source, title, width, year}}: {
  portrait: Portrait
}) {
  const frame = portraitFrame(frameId)
  const {texture} = useArtworkTexture(source)
  // A spot that would take the work shows green even out of reach, only faded.
  const fits = useGallery(s => s.placement?.fits === true)
  const inReach = useGallery(s => s.placement?.inReach === true)
  // The placard previews on the side it would hang, which flips when only the placard blocks a spot, and not at all for a work that never gets one.
  const placard = useGallery(s => s.placement?.placard ?? 'below')
  const gap = useGallery(s => world.placement.placardGap(s.placement?.wallId))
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
  const visual = useDisposable(useMemo(() => new PreviewVisual(width, height, frame.reach, texture && artworkWireframeNode(texture), {
    width: labelWidth,
    height: labelHeight,
  }), [frame, height, labelHeight, labelWidth, texture, width]))
  useFrame((_, delta) => {
    const {placement} = useGallery.getState()
    visual.update(placement?.fits === true, delta, placement?.inReach === true)
  })
  return <>
    <mesh position={[0, 0, frame.imageDepth + 0.01]}>
      <planeGeometry args={[width, height]} />
      <primitive attach='material' object={visual.imageMaterial} />
    </mesh>
    <mesh position={[0, 0, frame.front + 0.01]}>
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
      <mesh position={[0, label.y, placardMiddle + previewLift + portraitLabel.depth / 2 + 0.003]}>
        <primitive attach='geometry' object={visual.labelBorder} />
        <primitive attach='material' object={visual.labelBorderMaterial} />
      </mesh>
    </Branch>
  </>
}
