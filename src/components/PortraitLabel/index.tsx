import type {ElementTextSurface} from '#component/ElementText'
import type {PlacardSize} from '#src/lib/gallery/PlacardRoll.ts'
import type {Ref} from 'react'
import type {Group, Mesh} from 'three/webgpu'

import {useFrame} from '@react-three/fiber'
import Branch from 'branch-component'
import hsl from 'okhsl'
import {useEffect, useEffectEvent, useRef, useState} from 'react'
import {Vector3} from 'three/webgpu'

import ElementText, {lineWidth} from '#component/ElementText'
import placardVoices from '#src/lib/audio/placardVoices.ts'
import {playSound} from '#src/lib/gallery.ts'
import formatByline from '#src/lib/gallery/formatByline.ts'
import PlacardRoll, {placardMiddle} from '#src/lib/gallery/PlacardRoll.ts'
import portraitLabel, {placardHeight, placardWidth, portraitLabelLayout} from '#src/lib/gallery/portraitLabel.ts'

/** the painted card, which the text is painted on too, opaque, so a fusion’s warp, which bends the opaque scene, takes it along with the card */
const card: ElementTextSurface = {
  color: hsl.integer(91, 35, 92),
  roughness: 0.6,
}
/** how each line of a card is set: in a band `height` meters high whose middle lies `drop` meters under the card’s top edge, the title’s right in the middle of a card with nothing under it */
const lines = {
  heading: {
    color: '#3d4035',
    fontFamily: 'Georgia',
    fontSize: 0.63,
    height: 0.087,
    drop: portraitLabel.shortHeight / 2,
  },
  byline: {
    color: '#696653',
    fontFamily: 'sans-serif',
    fontSize: 0.64,
    height: 0.055,
    drop: 0.142,
  },
}
/** how far the face of a line reaches past its text at either end, so letters reaching past their advance keep their ink */
const bleed = 0.02
/** how far in front of where it would hang a placement preview shows the card */
export const previewLift = 0.015

type Preview = {
  color: number
  opacity: number
}
type PortraitLabelProps = {
  /** hangs the placard above the frame, for a low hang */
  above?: boolean
  creator?: string
  /** the gap between the frame and the card on this wall */
  gap?: number
  height: number
  /** whether a hung card holds off rolling to new text, which it readies meanwhile, like until the curator’s eye has gone back into the work */
  hold?: boolean
  /** Called once a hung card shows the lettering it is given and rests: as it mounts with it, or once it has rolled to it. */
  onShown?: () => void
  /** whether its flavor text is being written, which leaves the card as it was until it is */
  pending?: boolean
  preview?: Preview
  /** how far the work’s frame reaches out past its edges */
  reach: number
  title?: string
  width: number
  year?: number
}
/** what a card shows, either line possibly empty */
type Lettering = {
  byline: string
  heading: string
  /** both lines, which tells one lettering from another */
  key: string
}
/** the face of a line on a card: how wide it is and how much of that its text may take */
type LineFace = {
  maxWidth: number
  width: number
}
/** a lettering laid out on its card: the card’s size and the face of each line */
type CardLayout = PlacardSize & {
  byline: LineFace
  heading: LineFace
}

const lettering = (title = '', byline = ''): Lettering => ({
  heading: title,
  byline,
  key: `${title}\n${byline}`,
})
const blank = lettering()
/** The lettering of a work’s card, blank without a title or a creator, since a year alone tells nothing worth a placard. */
const placardLettering = (title?: string, creator?: string, year?: number) => {
  if (!title && !creator) {
    return blank
  }
  return lettering(title, formatByline(creator, year))
}
/** The lettering a work’s card is to show, or none while its flavor text is being written. */
const writtenLettering = ({creator, pending, title, year}: Pick<PortraitLabelProps, 'creator' | 'pending' | 'title' | 'year'>) => (pending ? undefined : placardLettering(title, creator, year))
/** The face of a line `natural` meters wide on a card leaving `room` meters for its lines: as wide as its text with {@link bleed} round it, the text shrunk where it would not fit. */
const lineFace = (natural: number, room: number): LineFace => {
  const text = Math.min(natural, room)
  const width = text + 2 * bleed
  return {
    width,
    maxWidth: text / width,
  }
}
/** The size of the card the placement preview of a work `width` meters wide in a frame reaching `reach` out past its edges shows. */
export function previewPlacardSize(work: Pick<PortraitLabelProps, 'creator' | 'pending' | 'reach' | 'title' | 'width' | 'year'>): PlacardSize {
  const {width, height} = cardLayout(writtenLettering(work) ?? blank, work.width + 2 * work.reach)
  return {
    width,
    height,
  }
}

/** How a lettering is laid out on its card across a frame `frameWidth` meters wide: as wide as its longer line needs, as high as whether a line goes under its title. */
function cardLayout({byline, heading}: Lettering, frameWidth: number): CardLayout {
  const headingWidth = lineWidth(heading, lines.heading)
  const bylineWidth = lineWidth(byline, lines.byline)
  const width = placardWidth(Math.max(headingWidth, bylineWidth), frameWidth)
  const room = Math.max(0, width - 2 * portraitLabel.padding)
  return {
    width,
    height: placardHeight(Boolean(byline)),
    heading: lineFace(headingWidth, room),
    byline: lineFace(bylineWidth, room),
  }
}
/** how many cards have rolled, which tunes each roll’s sound a little apart */
let rolls = 0

/**
 * The placard of a work: its title over its creator and year on a painted card, or as a placement preview, the same on a tinted card. While its flavor text is being written, the card stays as it was, blank for a work that had none.
 * The card is as wide as its longer line needs, within its bounds and its frame’s width, and taller with a line under its title; its edge nearest the frame keeps its place.
 * A hung card that gets new text later waits until it is rasterized and nothing `hold`s it, then rolls round its long axis, changing its size along the way, and the text goes on its face while that points to the wall, to the sound of `placardVoices` from where it hangs; once it rests showing the text, it tells `onShown`.
 */
export default function PortraitLabel({width, height, reach, title, creator, year, pending, preview, above, gap, hold, onShown}: PortraitLabelProps) {
  const frameWidth = width + 2 * reach
  const {edge, side} = portraitLabelLayout(height, reach, above, portraitLabel.height, gap)
  const written = writtenLettering({
    creator,
    pending,
    title,
    year,
  })
  if (preview) {
    const shown = written ?? blank
    const layout = cardLayout(shown, frameWidth)
    return <group position={[0, edge + side * layout.height / 2, placardMiddle + previewLift]} userData={{portraitLabel: false}}>
      <Board preview={preview} size={layout} />
      <Face key={shown.key} layout={layout} lettering={shown} preview={preview} />
    </group>
  }
  return <group position={[0, edge, placardMiddle]} userData={{portraitLabel: true}}>
    <RollingCard frameWidth={frameWidth} hold={hold} side={side} written={written} onShown={onShown} />
  </group>
}

/** The hung card, which shows the lettering it is mounted with right away and rolls to show any `written` later, once it is rasterized and unless it is told to `hold`, its edge at its origin and the rest of it toward `side`, and calls `onShown` once it rests showing what is written. */
function RollingCard({frameWidth, hold, onShown, side, written}: {
  frameWidth: number
  hold?: boolean
  onShown?: () => void
  /** −1 for a card hanging down from its origin, 1 for one standing up from it */
  side: number
  written?: Lettering
}) {
  const [shown, setShown] = useState(() => written ?? blank)
  const [drawn, setDrawn] = useState<string>()
  const incoming = written && written.key !== shown.key ? written : undefined
  const shownLayout = cardLayout(shown, frameWidth)
  const layouts = new Map([[shown.key, shownLayout]])
  if (incoming) {
    layouts.set(incoming.key, cardLayout(incoming, frameWidth))
  }
  const turning = useRef<Group>(null)
  const board = useRef<Mesh>(null)
  const faces = useRef(new Map<string, Group>)
  const roll = useRef<{
    lettering: Lettering
    motion: PlacardRoll
  }>(null)
  const shownEvent = useEffectEvent(() => onShown?.())
  // Showing what is written without rolling to it, like as it mounts, it rests showing it at once.
  useEffect(() => {
    if (written?.key === shown.key && !roll.current) {
      shownEvent()
    }
  }, [shown.key, written?.key])
  useFrame((_, delta) => {
    if (!roll.current && !hold && incoming && drawn === incoming.key) {
      const target = layouts.get(incoming.key)!
      roll.current = {
        lettering: incoming,
        motion: new PlacardRoll(shownLayout, target),
      }
      if (turning.current) {
        const {x, y, z} = turning.current.getWorldPosition(new Vector3)
        const index = rolls++
        playSound(placardVoices({
          variation: Math.sin(index * 2.39996),
          width: target.width,
        }), `placard:${index}`, [x, y, z])
      }
    }
    const current = roll.current
    if (!current || !turning.current || !board.current) {
      return
    }
    const {motion} = current
    const wasTurned = motion.turned
    const running = motion.update(delta)
    // Whole turns leave it as it hangs. It rocks round the wall’s normal after rolling, which keeps it as far off the wall as the roll alone.
    turning.current.rotation.set(running ? motion.angle : 0, 0, motion.tilt, 'ZYX')
    turning.current.position.set(0, side * motion.height / 2 + motion.rise, motion.lift)
    // The card and whatever lettering is on it squash and stretch to its size of the moment, each lettering laid out for its own.
    board.current.scale.set(motion.width, motion.height, 1)
    for (const [key, face] of faces.current) {
      const layout = key === current.lettering.key ? motion.to : motion.from
      face.scale.set(motion.width / layout.width, motion.height / layout.height, 1)
    }
    if (motion.turned && !wasTurned) {
      // Swapped in this very frame, while the face points to the wall; the render that follows settles on the same.
      for (const [key, face] of faces.current) {
        face.visible = key === current.lettering.key
      }
      setShown(current.lettering)
    }
    if (!running) {
      roll.current = null
      if (written?.key === current.lettering.key) {
        onShown?.()
      }
    }
  })
  return <group position={[0, side * shownLayout.height / 2, 0]} ref={turning}>
    <Board size={shownLayout} ref={board} />
    {(incoming ? [shown, incoming] : [shown]).map(face => <group
      key={face.key} visible={face.key === shown.key} ref={group => {
        if (!group) {
          return
        }
        faces.current.set(face.key, group)
        return () => {
          faces.current.delete(face.key)
        }
      }}
    >
      <Face layout={layouts.get(face.key)!} lettering={face} onDrawn={() => setDrawn(face.key)} />
    </group>)}
  </group>
}
/** The lines of a `lettering` on the face of its card laid out by `layout`, which calls `onDrawn` once every line is rasterized. Mount one per lettering. */
function Face({layout, lettering: {heading, byline}, onDrawn, preview}: {
  layout: CardLayout
  lettering: Lettering
  onDrawn?: () => void
  preview?: Preview
}) {
  const [headingDrawn, setHeadingDrawn] = useState(!heading)
  const [bylineDrawn, setBylineDrawn] = useState(!byline)
  const done = headingDrawn && bylineDrawn
  const drawnEvent = useEffectEvent(() => onDrawn?.())
  useEffect(() => {
    if (done) {
      drawnEvent()
    }
  }, [done])
  const textMaterial = preview ? {
    color: preview.color,
    opacity: preview.opacity * 0.95,
    fog: false,
  } : undefined
  // The text lies on the card’s face; painted on it, it leaves no step that the ambient occlusion or the reflections would find.
  const face = portraitLabel.depth / 2 + 0.0002
  const top = layout.height / 2
  return <>
    <Branch if={heading}><ElementText color={preview ? '#ffffff' : lines.heading.color} fontFamily={lines.heading.fontFamily} fontSize={lines.heading.fontSize} frustumCulled={!preview} height={lines.heading.height} materialProps={textMaterial} maxWidth={layout.heading.maxWidth} name='portrait-label-title' position={[0, top - lines.heading.drop, face]} surface={preview ? undefined : card} text={heading} width={layout.heading.width} onReady={() => setHeadingDrawn(true)} /></Branch>
    <Branch if={byline}><ElementText color={preview ? '#ffffff' : lines.byline.color} fontFamily={lines.byline.fontFamily} fontSize={lines.byline.fontSize} frustumCulled={!preview} height={lines.byline.height} materialProps={textMaterial} maxWidth={layout.byline.maxWidth} name='portrait-label-creator' position={[0, top - lines.byline.drop, face]} surface={preview ? undefined : card} text={byline} width={layout.byline.width} onReady={() => setBylineDrawn(true)} /></Branch>
  </>
}
/** The card itself, a box of unit width and height scaled to `size`: a translucent tint while it belongs to a placement preview, otherwise the painted card. */
function Board({preview, ref, size}: {
  preview?: Preview
  ref?: Ref<Mesh>
  size: PlacardSize
}) {
  return <mesh castShadow={!preview} frustumCulled={!preview} name='portrait-label' scale={[size.width, size.height, 1]} ref={ref}>
    <boxGeometry args={[1, 1, portraitLabel.depth]} />
    <BoardMaterial preview={preview} />
  </mesh>
}
function BoardMaterial({preview}: {preview?: Preview}) {
  if (preview) {
    return <meshBasicNodeMaterial color={preview.color} depthWrite={false} fog={false} opacity={preview.opacity * 0.22} toneMapped={false} transparent />
  }
  return <meshStandardNodeMaterial color={card.color} roughness={card.roughness} />
}
