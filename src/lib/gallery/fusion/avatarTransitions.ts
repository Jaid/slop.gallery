import {environmentRandom} from '../../environmentSeed.ts'

/** The order also indexes the portal’s shader uniform. */
export const avatarTransitions = ['stir', 'eclipse', 'louvers', 'starfield'] as const
export type AvatarTransition = typeof avatarTransitions[number]

/** Each fusion draws independently, but replaying the same fusions under the same seed keeps their choreography. */
export function pickAvatarTransition(seed: number, fusionId: number): AvatarTransition {
  return environmentRandom(seed).makeChild(['fusion-avatar', fusionId]).rollItem(avatarTransitions)
}
