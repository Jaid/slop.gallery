import type PortraitFrame from '#src/frames/base/PortraitFrame.ts'

import DynamicImageMaterial from '#component/DynamicImageMaterial'
import PortraitLabel from '#component/PortraitLabel'
import FramedImage from '#src/components/Portrait/FramedImage.tsx'

/** a pixel of gray as a PNG, which decodes into a texture like any work’s image, so the images preparations draw are on the materials a work’s are */
export const preparedImage = new File([Uint8Array.fromBase64('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVQI12NoAAAAggCB3UNq9AAAAABJRU5ErkJggg==')], 'preparation.png', {type: 'image/png'})
/** the size of the work preparations draw, in meters, a usual 4:5 */
export const preparedWork = {
  width: 1,
  height: 1.25,
}

/** What every work shows whatever it wears, as `Portrait` draws it: its image as a flat placeholder while it decodes and flat once it has, both hung and faint while carried, and its placard. */
export function WorkParts() {
  const {width, height} = preparedWork
  return <>
    {[null, preparedImage].flatMap(source => [false, true].map(held => <mesh key={`${source ? 'image' : 'placeholder'}-${String(held)}`} castShadow>
      <planeGeometry args={[width, height]} />
      <DynamicImageMaterial opacity={held ? 0.3 : 1} size={preparedWork} source={source} toneMapped={false} transparent={held} />
    </mesh>))}
    <PortraitLabel creator='Slop Gallery' height={height} title='Preparation' width={width} year={2026} />
  </>
}

/** A frame round a work as `Portrait` draws it, hung and as the faint ghost the player carries, each with the work’s image in it. */
export function FrameParts({frame}: {frame: PortraitFrame}) {
  const {width, height} = preparedWork
  return [false, true].map(held => <FramedImage key={String(held)} frame={frame} height={height} held={held} width={width}>
    <DynamicImageMaterial opacity={held ? 0.3 : 1} size={preparedWork} source={preparedImage} toneMapped={false} transparent={held} />
  </FramedImage>)
}
