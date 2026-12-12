/**
 * The Lobby’s great chandeliers hang freely from their bosses, rod and all, like the Sienna’s from its canopy: no scripted collision animation either.
 * Far larger and from much farther up, they weigh about seven times as much, so a thrown orb sways one by a few degrees, back and forth every four seconds or so, for about a minute.
 * Masses are in kg, for each collider of a kind.
 */
export const lobbyChandelierPhysics = {
  angularDamping: 0.42,
  linearDamping: 0.06,
  armMass: 0.8,
  bellMass: 1,
  /** the upper hub’s and the lower one’s, which carries the larger tier */
  hubMasses: [3, 6],
  orbMass: 0.6,
  pendantMass: 1.2,
  ringMass: 0.1,
  stemMass: 1.2,
} as const
