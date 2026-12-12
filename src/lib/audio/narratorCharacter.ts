import {environmentRandom} from '../environmentSeed.ts'

/** Instructions follow this order from quiet to energetic and take at most one synonym from each group. */
export const narratorTraits: ReadonlyArray<ReadonlyArray<string> | string> = [
  // composure
  ['calm', 'composed'],
  // authority
  ['knowledgeable', 'erudite'],
  ['articulate', 'eloquent'],
  // understated humor
  ['dry', 'deadpan'],
  'wry',
  ['witty', 'humorous'],
  // sharp humor
  ['sarcastic', 'sardonic'],
  'self-deprecating',
  // playful humor
  ['cheeky', 'mischievous'],
  'conspiratorial',
  // energy
  'lively',
]
/** available Gemini TTS voices */
export const narratorVoices = ['Alnilam', 'Iapetus', 'Rasalgethi', 'Sadaltager', 'Umbriel', 'Zubenelgenubi']
const narratorNouns = ['narration', 'narrator', 'commentary', 'art gallery director']
const narratorSuffixes = ['', 'pleasant to listen to', 'easy to listen to', 'hooking the listeners', 'easily hooking the listener']

/** the narrator’s delivery instructions for the speech model in the environment of `seed`: 2 to 5 of its traits in their listed order, one noun and an optional suffix */
export function narratorCharacter(seed: number) {
  const random = environmentRandom(seed).makeChild('narrator-character')
  const count = random.makeChild('count').rollInteger(2, 5)
  const entries = random.makeChild('traits').pick(narratorTraits, count)
  const traits = entries.map(entry => (typeof entry === 'string' ? entry : random.makeChild(['synonym', entry[0]]).rollItem(entry)))
  const noun = random.makeChild('noun').rollItem(narratorNouns)
  const suffix = random.makeChild('suffix').rollItem(narratorSuffixes)
  return [...traits, noun, suffix].filter(Boolean).join(' ')
}

/** the narrator’s voice in the environment of `seed` */
export function narratorVoice(seed: number) {
  return environmentRandom(seed).makeChild('narrator-voice').rollItem(narratorVoices)
}
