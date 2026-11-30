import {environmentRandom} from '#src/lib/environmentSeed.ts'

/** Shader selectors, shared by all portal materials so a different roll needs no new pipeline. */
export const avatarTransitions = {
  vortex: 0,
  iris: 1,
  loom: 2,
  halftone: 3,
} as const

export type AvatarTransition = typeof avatarTransitions[keyof typeof avatarTransitions]

const choices = Object.values(avatarTransitions)

/** A seeded roll per fusion, not per ingredient or turn. The seed and opening order also reproduce the choice in captures. */
export function rollAvatarTransition(seed: number, fusionId: number): AvatarTransition {
  return environmentRandom(seed).makeChild(['fusion-avatar-transition', fusionId]).rollItem(choices)
}
