import type {CanvasMaterialId} from '#src/canvas_materials/lib/canvasMaterialIds.ts'
import type {ImageMapKind} from '#src/canvas_materials/lib/imageMaps.ts'
import type {CanvasParameters} from '#src/canvas_materials/lib/shaderParameters.ts'
import type {PortraitFrameId} from '#src/frames/lib/frameParameter.ts'
import type {MoodId} from '#src/moods/index.ts'
import type OrbContents from '#src/orbs/base/OrbContents.ts'
import type {PartyEffectId} from '#src/party_effects/index.ts'
import type {SizedImage} from '../ImageImporter.ts'
import type {Portrait} from '../types.ts'

import {imageMapReaders} from '#src/canvas_materials/lib/imageMaps.ts'
import {moods} from '#src/moods/index.ts'

import modelImage from '../../ai/modelImage.ts'
import {loadBlob} from '../actions.ts'
import {canvasImage, collageImages} from '../ImageImporter.ts'

/** How to ask for a picture and the map an instruction asks the image model to draw along with it in separate passes, the picture first and then its map of the finished picture alone, instead of asking one model for both at once, as a Slop Gallery service does. */
export type SeparatePasses = {
  /** the kind of map the instruction asks for along with the picture, as a further image of the answer, like the light map of a Christmas Orb’s result or the ghost map of a Spook Orb’s */
  map: ImageMapKind
  /** the instruction for the picture alone, without asking for the map */
  picture: string
}

/** Something an ingredient contributes to the fusion: an image the result is made of, an instruction to the image model, a frame the result wears, a canvas material its image is on or an effect the portal shows. */
export type IngredientContribution = {
  /** Only the portal crops the image. A merge always gets all of it. */
  crop?: Portrait['crop']
  /** It may still be in the making, like an item’s studio photograph. */
  image: Blob | Promise<Blob> | string
  kind: 'image'
} | {
  /** sent to the image model verbatim */
  instruction: string
  kind: 'instruction'
  /** the map it asks the image model to draw along with the picture, if any, and how to ask for the picture alone */
  separate?: SeparatePasses
} | {
  /** the canvas material the result’s image is painted or printed on wherever it arrives, an item’s taking precedence over a portrait’s; it gives an image model nothing to do */
  canvasMaterial: CanvasMaterialId
  /** the values the result’s image sets for shader parameters of it, those of the portrait that brings it along */
  canvasParameters?: CanvasParameters
  kind: 'canvasMaterial'
} | {
  /** the frame design the result wears wherever it arrives, instead of the frame of the room it arrives in */
  frame: PortraitFrameId
  kind: 'frame'
} | {
  /** the id of a party effect, which the portal shows besides its own choreography, like ghosts escaping it as the result flips out; it gives an image model nothing to do */
  effect: PartyEffectId
  kind: 'effect'
}
/** how the intro’s ember latches an ingredient on, see `FusionSound`: like a magnetic clamp charging up, or, for a glass ball like an orb, the same ending in a ping of glass */
export type IngredientLatch = 'charge' | 'glass'
/** what a fusion’s portal shows of an ingredient in its turn: an image, or the contents of an orb, which fill its disc */
export type IngredientLook = OrbContents | Pick<Portrait, 'crop' | 'source'>
/** an item as an ingredient of a fusion: any number of contributions, none at all for the Transparent Orb, and how the portal shows it */
export type ItemIngredient = {
  contributions: ReadonlyArray<IngredientContribution>
  /** its glow, which tints the portal */
  glow?: number
  /** how the intro’s ember latches it on, by default charging up */
  latch?: IngredientLatch
  /** what the portal shows of the ingredient instead of its images: the contents of an orb, which fill its disc; never part of the result */
  look?: OrbContents
  /** the id of the mood it brings, like an orb’s, which, where the ingredient contributes instructions, stands in for them when the result is made locally, without AI: the mood is rendered into the result as it shows over the world, see `src/lib/rendering/moodArtwork.ts` */
  mood?: MoodId
}
/** an ingredient of a fusion: a portrait or an item */
export type FusionIngredient = ItemIngredient & {
  kind: 'item' | 'portrait'
  /** what it is called, like a portrait’s title or “Spook Orb”, left out for a portrait without a title */
  title?: string
}
/** the prompt of an image model call: the images in a format image models take, and the text */
export type ImagePrompt = {
  images: Array<Uint8Array>
  text: string
}

/** the fewest ingredients a fusion has */
export const minimumIngredients = 2
/** the most ingredients a fusion has */
export const maximumIngredients = 4
/** what the image model is asked to do when it gets several images to make one of, ahead of the instructions */
export const fusionInstruction = 'Please merge the provided images into a single result. It’s up to you to decide how to merge them. For example, if one image is a character and another one is a scene, you can place the character in the scene. If several images show a character, you could come up with a cool fusion of them or you could insert one character into another’s scene or you could show them together – whatever makes sense to you. Feel free to be creative and artistic and come up with a result that is funny or interesting or clever or mind-blowing'

/** Whether the portal shows the look as an image, which it decodes, rather than as what fills its disc otherwise, the contents of an orb. */
export function isImage(look: IngredientLook): look is Pick<Portrait, 'crop' | 'source'> {
  return 'source' in look
}

/** A portrait as an ingredient, which contributes its image and its canvas material, if it has one, with its values for the material’s shader parameters. */
export function portraitIngredient({canvasMaterial, canvasParameters, crop, source, title}: Pick<Portrait, 'canvasMaterial' | 'canvasParameters' | 'crop' | 'source' | 'title'>): FusionIngredient {
  return {
    kind: 'portrait',
    ...title === undefined ? {} : {title},
    contributions: [
      {
        kind: 'image',
        image: source,
        crop,
      },
      ...canvasMaterial ? [
        {
          kind: 'canvasMaterial' as const,
          canvasMaterial,
          ...canvasParameters ? {canvasParameters} : {},
        },
      ] : [],
    ],
  }
}

/** An item called `title` as an ingredient, with its contributions and how the portal shows it. */
export function itemIngredient(title: string, ingredient: ItemIngredient): FusionIngredient {
  return {
    ...ingredient,
    kind: 'item',
    title,
  }
}

/**
 * A fusion’s ingredients and everything they contribute, gathered into what its result is made of. A fusion has {@link minimumIngredients} to {@link maximumIngredients} ingredients, each a portrait or an item; the first is always the hung portrait, whose portal it is and which the result replaces.
 * The recipe decides whether there is anything for an image model to do at all, writes the model’s prompt or makes the result locally, without AI, and picks the frame, the canvas material and the glow.
 */
export default class FusionRecipe {
  readonly ingredients: ReadonlyArray<FusionIngredient>

  constructor(ingredients: ReadonlyArray<FusionIngredient>, private readonly forcedCanvasMaterial?: CanvasMaterialId) {
    if (ingredients.length < minimumIngredients || ingredients.length > maximumIngredients) {
      throw new RangeError(`A fusion has ${minimumIngredients} to ${maximumIngredients} ingredients, not ${ingredients.length}.`)
    }
    if (ingredients[0].kind !== 'portrait') {
      throw new TypeError('The first ingredient of a fusion is always a portrait.')
    }
    this.ingredients = ingredients
  }

  /** the canvas material contributed that the result’s image is on, see {@link canvasMaterial}, with the values it sets for its shader parameters */
  private get canvas() {
    const contributed = (kind: FusionIngredient['kind']) => this.contributionsOf('canvasMaterial', kind).at(0)
    return contributed('item') ?? contributed('portrait')
  }

  /** the canvas material the result’s image is on: the page’s override, otherwise the first one an item contributed, like an orb’s, otherwise the first one a portrait brought along, the hung portrait’s before the others’; without any, it shows flat */
  get canvasMaterial() {
    return this.forcedCanvasMaterial ?? this.canvas?.canvasMaterial
  }

  /** the values the result’s image sets for shader parameters of its canvas material, those of the portrait that brought it along, if any */
  get canvasParameters() {
    const canvas = this.canvas
    return this.forcedCanvasMaterial && this.forcedCanvasMaterial !== canvas?.canvasMaterial ? undefined : canvas?.canvasParameters
  }

  /** the ids of the party effects the portal shows, each once, in the order of their ingredients */
  get effects() {
    return [...new Set(this.contributionsOf('effect').map(contribution => contribution.effect))]
  }

  /** the frame contributed first, which the result wears wherever it arrives; without one, the room it arrives in frames it */
  get frame() {
    return this.contributionsOf('frame').at(0)?.frame
  }

  /** the glow of the first ingredient with one, which tints the portal; the portal’s own colors without one */
  get glow() {
    return this.ingredients.find(ingredient => ingredient.glow !== undefined)?.glow
  }

  /** how a result made locally, without AI, is made: a collage of several images, or a single image with the moods standing in for the instructions rendered into it */
  get handmade() {
    return this.imageCount > 1 ? 'collage' : 'mood'
  }

  /** how many images are contributed */
  get imageCount() {
    return this.contributionsOf('image').length
  }

  /** the contributed instructions to the image model, in the order of their ingredients */
  get instructions() {
    return this.requestedMap ? this.contributionsOf('instruction').map(contribution => contribution.instruction) : this.pictureInstructions
  }

  /** how the intro’s ember latches each ingredient on, in their order */
  get latches(): Array<IngredientLatch> {
    return this.ingredients.map(ingredient => ingredient.latch ?? 'charge')
  }

  /** what the portal shows of the ingredients right away, in their order: each one’s look, or its contributed images that are at hand already */
  get looks(): Array<IngredientLook> {
    return this.ingredients.flatMap<IngredientLook>(({contributions, look}) => look ?? contributions.flatMap(contribution => (contribution.kind === 'image' && !(contribution.image instanceof Promise) ? {
      source: contribution.image,
      crop: contribution.crop,
    } : [])))
  }

  /** the moods that stand in for the instructions of their ingredients when the result is made locally, without AI, in the order of their ingredients, each once: those of ingredients that contribute instructions, as far as a mood changes anything in a picture */
  get moods() {
    const brought = this.ingredients.flatMap(ingredient => (ingredient.mood && ingredient.contributions.some(contribution => contribution.kind === 'instruction') ? [moods[ingredient.mood]] : []))
    return [...new Set(brought)].filter(mood => mood.drawsIntoArtwork)
  }

  /** the contributed images still in the making of ingredients without a look, which the portal shows once they are made */
  get pendingLooks(): Array<Promise<Blob>> {
    return this.ingredients.flatMap(({contributions, look}) => (look === undefined ? contributions.flatMap(contribution => (contribution.kind === 'image' && contribution.image instanceof Promise ? [contribution.image] : [])) : []))
  }

  /** The instructions for a service that draws the picture first and makes its map from that picture. */
  get pictureInstructions() {
    return this.contributionsOf('instruction').map(({instruction, separate}) => separate?.picture ?? instruction)
  }

  /** The map an instruction asks the image model to draw along with the picture that the result’s canvas material reads, like the light map of a Christmas Orb’s result on `blinking` or the ghost map of a Spook Orb’s on `haunted`. None on another canvas material, like one the page forces, which would leave it unread, and none for a canvas material a portrait brought along alone, as inheriting it asks for no new map. */
  get requestedMap(): ImageMapKind | undefined {
    return this.contributionsOf('instruction').find(({separate}) => separate && imageMapReaders[separate.map] === this.canvasMaterial)?.separate?.map
  }

  /** whether the hung portrait’s own image is all there is for an image model to work with, no other image and no instruction: then no model is asked, and the portrait comes back out of the portal as it went in, only framed anew */
  get unchanged() {
    return this.imageCount <= 1 && !this.instructions.length
  }

  /** The image model’s prompt: the {@link modelImages}, and the text, which is the fusion instruction where there are several images, followed by the contributed instructions. */
  async content(): Promise<ImagePrompt> {
    const images = await this.modelImages()
    return {
      images,
      text: this.text(images.length),
    }
  }

  /** The contributed images the result is made of, in the order of their ingredients, once all of them are made. */
  async images() {
    return Promise.all(this.contributionsOf('image').map(contribution => contribution.image))
  }

  /** Makes the result locally, without AI: a collage of the contributed images with every mood that stands in for instructions rendered into it, see {@link moods}. Throws where there is nothing to make by hand, like an instruction without a mood. */
  async local(): Promise<SizedImage> {
    const sources = await this.images()
    const collage = sources.length > 1 ? await collageImages(sources) : undefined
    const {moods: standIns} = this
    if (!standIns.length) {
      if (!collage) {
        throw new Error('Nothing in this fusion can be made without AI.')
      }
      return canvasImage(collage)
    }
    const {renderMoodArtwork} = await import('../../rendering/moodArtwork.ts')
    return renderMoodArtwork(collage ?? await loadBlob(sources[0]), standIns, {minimumShortEdge: 1024})
  }

  /** Every contributed image in the order of its ingredient, once all of them are made, re-encoded where image models reject its format. */
  async modelImages() {
    const sources = await this.images()
    // Image models reject formats like JXL, which the default works come in.
    return Promise.all(sources.map(async source => modelImage(await loadBlob(source))))
  }

  /** the text of the image model’s prompt for `images` images */
  text(images: number) {
    return [...images > 1 ? [fusionInstruction] : [], ...this.instructions].join('\n\n')
  }

  /** every contribution of the kind, in the order of the ingredients, only those of portraits or of items if `from` says so */
  private contributionsOf<Kind extends IngredientContribution['kind']>(kind: Kind, from?: FusionIngredient['kind']) {
    return this.ingredients.filter(ingredient => !from || ingredient.kind === from).flatMap(ingredient => ingredient.contributions.filter((contribution): contribution is Extract<IngredientContribution, {kind: Kind}> => contribution.kind === kind))
  }
}
