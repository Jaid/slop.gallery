import hsl from 'okhsl'

import RolledPromptOrb from '../base/RolledPromptOrb.ts'
import GhostsOrbContents from './GhostsOrbContents.ts'

/**
 * how the ghosts should haunt the picture, right after the rolled words: taking part in it, in front of its subject as well as behind it, so it reacts to them, rather than crowding round it like a background layer, which is how Nano Banana 3 drew them without (Jaid’s note and first sentence of 13.12.2026)
 * In 38 takes of the 19 works Nano Banana 3 was asked about with it (13.12.2026), a vision model graded how the ghosts took part 2.9 of 3, against 1.7 without these words and 2.5 with the first sentence alone.
 */
const haunting = 'Come up with creative, cohesive ways to make the ghosts interact with the subject and the scene, so it looks like they actually belong to the composition and have an impact instead of being an arbitrary background layer. They can cling to the subject, embrace it, whisper to it, reach through it, possess it or rise from what it holds, in front of it as well as behind it, and the subject and the scene can react to them'
/**
 * what the answer should bring, so it holds the haunted picture without its ghosts and a ghost map of them in grays on black, which the Spook Orb’s canvas material reveals seen at a slant, in the style of the Christmas Orb’s prompt
 * Nano Banana 3 answered every one of 414 takes of 15 wordings of it with both images (13.12.2026), the picture an opaque JPEG, eerier than the work but recognizably it, the ghost map a gray JPEG, pixel for pixel; these words in 38 takes of 19 works, at 1K in 15–32 s for $ 0.08 each. A ghost map tends to copy things of the picture, faint outlines or, now and then, whatever a ghost holds or something white like teeth, a sword or a bicycle, the more so the more the ghosts take part in the scene: the pure black, the cutouts both ways and the empty canvas cut how much a vision model saw copied to 1.45 of 3, from 2.3 with Jaid’s draft and 1.4 for ghosts that kept to the background.
 */
const ghostMap = `Your output should be two images, two layers of the haunted picture: everything but the ghosts, and the ghosts alone

## image 1

the haunted picture, but without the ghosts – as if they were invisible

Everything else that comes with the haunting should stay in it, like mist, cold light, how the subject reacts to the ghosts or traces they left behind. Feel free to adjust the atmosphere, lighting, weather, daytime or color palette of bright images to make them eerie and give the in-engine ghosts more presence

## image 2

a ghost map: a grayscale image on pure black (#000000) containing nothing but the ghosts that haunt the scene of image 1

It should be pixel-aligned with image 1, so that it can be laid exactly over image 1. It will then be used in a game engine that reveals the ghost map conditionally: everything in image 2 that is not black lights up as a ghost

Draw it on an empty black canvas instead of starting from a copy of image 1

So everything in image 1 that is not a ghost (characters, objects, the background) stays pure black in image 2 – no outlines, silhouettes or highlights of it. Where a ghost is in front of something, image 2 shows the ghost; where something is in front of a ghost, image 2 stays black there

The brightness controls how strongly a ghost shows: #FFFFFF for its most vivid parts, darker grays for faint, see-through parts like wisps, and #000000 wherever there is no ghost. Paint their faces, shapes and folds through these grays

No colors needed – the engine tints the ghosts itself`
/**
 * what a Slop Gallery service is asked to paint instead, before it has another model draw the ghost map of the finished picture alone: the picture as if ghosts haunted it, but without a ghost in it, its characters frightened and the scene full of uncanny inconsistencies (Jaid’s words of 15.12.2026)
 * Muse painted all 7 works asked this way eerier and darker, recognizably the same and without a ghost, their characters frightened, now and then with something uncanny, like a sky swirling into a vortex or a rock floating over the ground (15.12.2026). Words that listed such things, like a shadow cast by nothing, got the same handprints and footprints painted into nearly every work.
 */
const unseen = 'Make this picture look like it is haunted by ghosts, but without showing any: its characters are frightened, and the scene has unusual, uncanny inconsistencies. Don’t paint any ghosts, spirits or apparitions.'

/** Blinking ghosts drifting through green mist. It lets ghosts haunt a work, which show themselves only to whoever sees it at a slant, and its own ghosts escape the portal as the result flips out. */
export default class SpookOrb extends RolledPromptOrb {
  readonly adjectives = [
    // presence
    'spooky',
    ['ghostly', 'spectral', 'phantasmal', 'wraithlike'],
    ['ethereal', 'otherworldly'],
    ['haunted', 'poltergeist-ridden'],
    'restless',
    'whispering',
    // atmosphere
    'misty',
    'shadowy',
    'glowing',
    ['mysterious', 'uncanny'],
    // magic
    ['enchanted', 'bewitched'],
    'cursed',
    ['occult', 'séance-like'],
    'possessed',
  ]
  /** It shows the picture flat and reveals the ghosts of the ghost map seen at a slant. */
  override readonly canvasMaterial = 'haunted'
  readonly change = 'add ghosts that make it'
  readonly color = hsl.integer(156, 89, 75)
  readonly contents = new GhostsOrbContents
  override readonly effect = 'ghosts'
  readonly frame = ['abyss', 'maelstrom', 'rift', 'seance'] as const
  /** Its ghosts take part in the scene, then it asks for the picture without them and a ghost map of them. */
  override readonly guidance = `${haunting}\n\n${ghostMap}`
  readonly id = 'spook'
  readonly mood = 'spook'
  readonly premise = 'This picture is in a ghost story – something otherworldly has slipped into it.'
  /** Its prompt asks for a ghost map of the ghosts it lets into the picture, which it leaves them out of; a service paints the picture haunted without a ghost and then draws the ghosts it left out of the finished picture. */
  override readonly separate = {
    map: 'ghost',
    picture: unseen,
  } as const
  readonly title = 'Spook Orb'
}
