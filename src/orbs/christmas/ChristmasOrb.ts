import {christmasColors} from '#src/lib/materials/christmasColors.ts'

import PromptOrb from '../base/PromptOrb.ts'
import FirTreeOrbContents from './FirTreeOrbContents.ts'

/** what the image model is asked to do to the picture: Jaid’s Christmas prompt of 10.12.2026, made in the Christmas Orb playground, which leaves the decoration to the image model */
const restyle = 'Please make a Christmas-themed variant of this image'
const unlit = `All the Christmas light bulbs in this image should be turned off. Non-Christmas bulbs can have their glow painted in (or retained if coming from the input)

Feel free to adjust the atmosphere, environment lighting, weather, daytime or color palette of bright images to give the in-engine light bulbs more presence`
/**
 * what follows it, so the same answer brings the picture with every Christmas bulb switched off, free to darken a bright picture for the lights, and a light map of every Christmas light on transparency in the color and brightness of the light it gives off, without glow, which the `blinking` canvas material switches on: Jaid’s of the evening of 10.12.2026
 * Nano Banana 3 answers the picture as an opaque JPEG and the light map as a PNG with real alpha, both in 15–24 s at 1K (4 of 4 Christmas Orb fusions as the game asks for them, 10.12.2026); now and then it paints a transparency checkerboard into the light map instead, which then fails to count as one.
 */
const lightMap = `Your output should be two images

## image 1

the decorated picture, containing Christmas-themed additions

${unlit}

## image 2

an overlay that masks all the Christmas-related light-emitting objects (primarily bulbs) of image 1 in the color their light will emit

The background (so the pixels that are not part of a bulb) should be transparent, so please output image 2 with an alpha channel

It should be pixel-aligned with image 1, so that it can be laid exactly over image 1. It will then be used in a game engine to turn the lights of image 1 on and off dynamically

The brightness of a bulb mask controls the intensity the underlying light from image 1 will glow with. So a strong neutral light can be represented with #FFFFFF, a weaker one could be #888888. A strong red light could be represented with #FF0000, a weaker one with #880000. Every color is allowed

No need to paint the glow around the solid objects – that is handled by the engine`

/** Christmas Eve in a glass bauble: a little fir tree in the snow, wound with fairy lights, hung with baubles and crowned with a golden star, presents under it and snow drifting down round it. It dresses a work up for Christmas with fairy lights that blink on it, and a string of fairy lights winds itself up into a tree round the portal to “Jingle Bells” as the result flips out. */
export default class ChristmasOrb extends PromptOrb {
  /** Its result’s fairy lights blink over the Frost Orb’s snow crust, from the light map the image model draws along with it. */
  override readonly canvasMaterial = 'blinking'
  readonly color = christmasColors.red
  readonly contents = new FirTreeOrbContents
  override readonly effect = 'lights'
  readonly frame = ['garland', 'velvet'] as const
  readonly id = 'christmas'
  readonly mood = 'christmas'
  /** Its prompt asks for a light map of the picture’s Christmas bulbs, which the `blinking` canvas material switches on; a service draws the light map of the decorated picture with its bulbs switched off. */
  override readonly separate = {
    map: 'light',
    picture: `${restyle}. Decorate it with a string of clearly visible, colorful Christmas light bulbs.\n\n${unlit}`,
  } as const
  readonly title = 'Christmas Orb'

  /** the same for every environment: the restyle prompt and, a blank line between, the light map prompt */
  prompt() {
    return `${restyle}\n\n${lightMap}`
  }
}
