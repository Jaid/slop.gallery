import {environmentRandom} from '../../environmentSeed.ts'

/** The modes of the portal disc’s avatar shader. Stir is also the original marbled result reveal. */
export const avatarTransitions = {
  stir: 0,
  iris: 1,
  louvers: 2,
  undertow: 3,
} as const

/** Each portal opening gets a roll of its own, reproducible when filming the same sequence of fusions. */
export function rollAvatarTransition(seed: number, fusionId: number) {
  return environmentRandom(seed).makeChild(['fusion-avatar', fusionId]).rollItem(Object.values(avatarTransitions))
}
