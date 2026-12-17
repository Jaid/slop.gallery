import type {CanvasMaterialId} from '#src/canvas_materials/lib/canvasMaterialIds.ts'
import type {ImageMaps} from '#src/canvas_materials/lib/imageMaps.ts'
import type {CanvasParameters} from '#src/canvas_materials/lib/shaderParameters.ts'
import type {FrameChoice} from '#src/frames/lib/frameChoice.ts'
import type {PortraitFrameId} from '#src/frames/lib/frameParameter.ts'
import type {Orb} from '#src/orbs/index.ts'
import type {CaptionLanguage} from '../ai/captionLanguage.ts'
import type {ArtworkCrop} from '../ai/cropDecision.ts'
import type {portraitRatioIds} from '../placement/portraitSlots.ts'
import type {PlacementIssue} from '../placement/wallGeometry.ts'
import type {ItemIngredient} from './fusion/FusionRecipe.ts'
import type {PlacardSide} from './portraitLabel.ts'
import type {Quat as MathQuat, Vec3 as MathVec3} from 'math'
import type {NarrationTiming} from 'use-narrator/core'

export type {Quat, Vec3} from 'math'
/** a recording of a work’s title and description, as `PortraitNarration` reads them, with when its words are spoken */
export type Narration = {
  audio: string
  timing?: NarrationTiming
}
export type Portrait = {
  /** the surface its image is painted or printed on; the image shows flat if left out */
  canvasMaterial?: CanvasMaterialId
  /** the values it sets for shader parameters of its canvas material, like the azulejo’s tile size; the canvas material’s fields hold the others */
  canvasParameters?: CanvasParameters
  /** the language the curator was asked to write this description in, for the narrator’s delivery instructions */
  captionLanguage?: CaptionLanguage
  /** who made it, left out until anyone tells, like a work brought in until its flavor text is written */
  creator?: string
  /** The square the collection shows and the portal inscribes its avatar in, the middle square while unknown. */
  crop?: ArtworkCrop
  /** what the gallery tells about it, its flavor text, left out until it is written */
  description?: string
  flavorJob?: symbol
  /** the frame the work wears for good, the default frame if left out: a default work’s that of the room whose slot it was hung in, any other work’s that of the room it arrived in */
  frame?: PortraitFrameId
  fusing?: boolean
  fusionJob?: symbol
  height: number
  hung: boolean
  id: string
  imported?: boolean
  /** whether the player has interacted with it in this session: interpreted it, listened to it, grabbed it or viewed it with V, on the work itself or on its name plate */
  interacted?: boolean
  /** whether the placard hangs above the frame instead of below it, as in a low slot */
  labelAbove?: boolean
  /** the maps the image model drew along with its image, if it did, by their kind, each as it came, for a canvas material that reads them: the light map of a Christmas Orb’s result, whose bulbs `blinking` switches on, or the ghost map of a Spook Orb’s, whose ghosts `haunted` reveals seen at a slant */
  maps?: ImageMaps
  narration?: Narration
  orientation?: MathQuat
  pending?: boolean
  /** the title of the portfolio this work comes from; imports and fusion results have none */
  portfolioTitle?: string
  position: MathVec3
  reserved?: boolean
  rotation: number
  source: Blob | string
  /** the angular velocity a loose work takes off with, in radians per second around the world axes, along with `velocity` */
  spin?: MathVec3
  /** its name, left out until it has one, like a work brought in until its flavor text is written */
  title?: string
  velocity?: MathVec3
  wallId?: string
  width: number
  /** the title, creator and year the curator wrote for it while the curator’s eye held its name plate, which it takes on only once the plate has rolled to them, so nothing tells them any sooner, like the hint as the player aims at it, see `withholdCaption` */
  withheld?: Pick<Portrait, 'creator' | 'title' | 'year'>
  /** when it was made, left out where nobody knows */
  year?: number
}
/** a grabbable object thrown into a hung portrait, which it then fuses with as an ingredient */
export type ThrownItem = {
  /** whether a success uses it up, like an orb, instead of the portal spitting it back out */
  consumable?: boolean
  id: string
  /** The item as an ingredient, with what it contributes to the fusion, by default a studio photograph of it as it is now. Called once, after the portrait is reserved for the fusion. */
  ingredient: () => ItemIngredient
  /** the kind of orb it is, if it is one */
  orb?: Orb
  /** the orb a success that uses it up leaves of it, which flips out of the portal after the result, like the clear glass of a themed orb */
  remains?: Orb
  title: string
}
/** what a fusion leaves of an item it uses up, an orb of its own, like the clear glass of a themed orb: it enters the world hidden in the portal’s middle as the portal opens, flips out after the result and leaves the world again if the fusion didn’t use the item up after all */
export type FusionRemains = {
  /** its prop’s id, unique in the world */
  id: string
  orb: Orb
  /** where it enters the world, in the portal’s middle */
  position: MathVec3
}
/** the aspect ratios of default works and their slots, as width:height */
export type PortraitRatio = typeof portraitRatioIds[number]
/** A recording reads the work’s description. A work without one can still have a title and byline. */
export type ArtworkStory<Recording> = {
  description: string
  narration: Recording
} | {
  description?: string
  narration?: never
}
/** a default work of the world, before it hangs in a portrait slot, on its own canvas material unless `?canvas_material` puts it on another */
export type Artwork = Pick<Portrait, 'canvasMaterial' | 'canvasParameters' | 'creator' | 'id' | 'year'> & Required<Pick<Portrait, 'portfolioTitle' | 'title'>> & ArtworkStory<Narration> & {
  ratio: PortraitRatio
  source: string
}
/** a spot on a wall reserved for one default work of matching ratio; players rehang works by wall collisions instead */
export type PortraitSlot = {
  /** the frames of the slot’s room, of which its work wears its own roll, the default frame if left out */
  frame?: FrameChoice
  height: number
  id: string
  /** whether the slot hangs low and its work’s placard goes above the frame */
  labelAbove?: boolean
  /** center of the frame, hanging in front of its wall */
  position: MathVec3
  /** Default works fill free slots of higher priority first, and slots of equal priority in random order. */
  priority: number
  ratio: PortraitRatio
  rotation: number
  wallId: string
  width: number
}
export type Placement = {
  /** whether the spot itself takes the artwork, however far away it is */
  fits: boolean
  inReach: boolean
  /** where the placard goes: on the work’s own side unless only the other one leaves the spot free, or nowhere for a work that never gets one */
  placard: PlacardSide
  position: MathVec3
  /** why the artwork cannot hang here, or an empty string if it can */
  reason: PlacementIssue | ''
  rotation: number
  valid: boolean
  wallId: string
}
export type {NarrationState} from 'use-narrator/core'
export type PlayerPose = {
  pitch: number
  /** World-space feet position, independent of head bob and inspection cameras. */
  position: MathVec3
  yaw: number
}

/** named player pose that `?spawn` starts at and T cycles through in `?development` */
export type SpawnBookmark = PlayerPose & {
  /** snake_case name that `?spawn` refers to */
  id: string
}

/** named camera view for `?spawn`, which starts the player flying with its eyes there, looking through its field of view (with `?development` or `?fov`, through the game’s own), and for `scripts/snap.ts --bookmark` */
export type CameraBookmark = {
  /** camera angle in radians, Euler order YXZ like the player’s look: yaw 0 looks toward −z, positive pitch looks up */
  aim: {
    pitch: number
    yaw: number
  }
  /** vertical field of view in degrees */
  fov: number
  /** engine time in seconds that every animation stands still at, like `?frozen_time` */
  frozenTime?: number
  /** snake_case name that `?spawn` refers to */
  id: string
  /** camera (eye) position in meters */
  position: MathVec3
  /** frame width divided by height, which snaps render at */
  ratio: number
  /** environment seed like `?seed`, for views that depend on random details; not applied yet */
  seed?: number
}
