import {environmentRandom} from '../../environmentSeed.ts'

/** The branches of the portal’s shared avatar shader. Keep their order for seeded replays. */
export const avatarTransitions = {
  vortex: 0,
  iris: 1,
  shards: 2,
  loom: 3,
} as const

const transitions = Object.values(avatarTransitions)

/** A separate roll for each fusion, reproducible when filming with the same seed. */
export function pickAvatarTransition(seed: number, fusionId: number) {
  return environmentRandom(seed).makeChild(['fusion-avatar', fusionId]).rollItem(transitions)
}
