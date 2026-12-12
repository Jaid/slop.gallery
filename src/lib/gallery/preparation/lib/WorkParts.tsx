import type {CanvasMaterialId} from '#src/canvas_materials/lib/canvasMaterialIds.ts'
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
/** the size of the image preparations draw on a canvas material, in meters, a fifth of {@link preparedWork}: its pipeline is the same on works of every size, while what some lay out for each image grows with it, like the impasto’s strokes, which a preparation keeps for the page’s life */
const preparedCanvas = {
  width: 0.2,
  height: 0.25,
}

/** What every work shows whatever it wears, as `Portrait` draws it: its image as a flat placeholder while it decodes and flat once it has, both hung and faint while carried, and its placard. */
export function WorkParts() {
  const {width, height} = preparedWork
  return <>
    {[null, preparedImage].flatMap(source => [false, true].map(held => <mesh key={`${source ? 'image' : 'placeholder'}-${String(held)}`} castShadow>
      <planeGeometry args={[width, height]} />
      <DynamicImageMaterial opacity={held ? 0.3 : 1} size={preparedWork} source={source} toneMapped={false} transparent={held} />
    </mesh>))}
    <PortraitLabel creator='Slop Gallery' height={height} reach={0} title='Preparation' width={width} year={2026} />
  </>
}

/** A work’s image on the canvas material as `Portrait` draws it hung, once the image decoded; carried, it shows flat, like {@link WorkParts} draws it. */
export function CanvasParts({canvasMaterial}: {canvasMaterial: CanvasMaterialId}) {
  const {width, height} = preparedCanvas
  return <mesh castShadow>
    <planeGeometry args={[width, height]} />
    <DynamicImageMaterial canvasMaterial={canvasMaterial} size={preparedCanvas} source={preparedImage} toneMapped={false} />
  </mesh>
}

/** A frame round a work as `Portrait` draws it, hung and as the faint ghost the player carries, each with the work’s image in it. */
export function FrameParts({frame}: {frame: PortraitFrame}) {
  const {width, height} = preparedWork
  return [false, true].map(held => <FramedImage key={String(held)} frame={frame} height={height} held={held} width={width}>
    <DynamicImageMaterial opacity={held ? 0.3 : 1} size={preparedWork} source={preparedImage} toneMapped={false} transparent={held} />
  </FramedImage>)
}
