import {environmentRandom} from '#src/lib/environmentSeed.ts'

import PromptOrb from './PromptOrb.ts'

/** A prompt orb whose prompt the environment seed rolls: its premise and the change it asks for, described by a few of its adjectives, then whatever guidance it gives along, the same in every environment. */
export default abstract class RolledPromptOrb extends PromptOrb {
  /** how many of its adjectives a prompt may name, one of which the environment seed picks */
  readonly adjectiveCounts: ReadonlyArray<number> = [3, 4, 5]
  /**
   * what the prompt describes the reworked image by, ordered so that neighboring adjectives in a prompt belong together; the environment seed picks as many entries as it picked of {@link adjectiveCounts}
   * Synonyms share an entry, of which a prompt names at most one.
   */
  abstract readonly adjectives: ReadonlyArray<ReadonlyArray<string> | string>
  /** what the image model is asked to do to the image, leading into the adjectives */
  abstract readonly change: string
  /** the word that joins the last of the adjectives a prompt names to the others: `or` leaves the image model free to pick among them, `and` asks for all of them */
  readonly conjunction: string = 'or'
  /** what the prompt goes on with after the rolled words, the same in every environment: how the image model should go about the change and what its answer should bring, like the Spook Orb’s ghosts taking part in the scene and its picture without them along with a ghost map of them; nothing by default, which leaves the answer the image */
  readonly guidance?: string
  /** the opening sentence of the prompt, which sets the scene for the image model */
  abstract readonly premise: string

  /** the orb’s whole instruction to the image model in the environment of `seed`, sent verbatim along with the image: its {@link rolledPrompt}, then, a blank line between, its {@link guidance}, if any */
  prompt(seed: number) {
    const rolled = this.rolledPrompt(seed)
    return this.guidance === undefined ? rolled : `${rolled}\n\n${this.guidance}`
  }

  /** what the environment of `seed` rolls of the prompt: its premise and change, then 3 to 5 of its adjectives in their listed order, never two synonyms, the last one joined by its {@link conjunction} */
  rolledPrompt(seed: number) {
    const random = environmentRandom(seed).makeChild(['orb', this.id])
    const count = random.makeChild('count').rollItem(this.adjectiveCounts)
    const entries = random.makeChild('adjectives').pick(this.adjectives, count)
    const adjectives = entries.map(entry => (typeof entry === 'string' ? entry : random.makeChild(['synonym', entry[0]]).rollItem(entry)))
    return `${this.premise}\n\nPlease edit this image and ${this.change} ${adjectives.slice(0, -1).join(', ')} ${this.conjunction} ${adjectives.at(-1)}.`
  }
}
