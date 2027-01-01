import type {Light, LightShadow, Object3D} from 'three/webgpu'

import {Color} from 'three/webgpu'

import {lampOf} from './lamps.ts'
import {sceneLights} from './sceneLights.ts'

type Level = {
  /** the intensity the light’s owner gave it */
  base: number
  /** what {@link applyLightLevels} last turned it into */
  written: number
}

/** each light’s intensity as its owner set it, and as {@link applyLightLevels} last wrote it */
const levels = new WeakMap<Light, Level>

/** `userData` key that marks the shadow pool’s own lights, which nothing but the pool sets */
export const shadowSlotKey = 'shadowSlot'
/** whether a light is one of the shadow pool’s */
export const isShadowSlot = (light: Object3D) => Boolean(light.userData[shadowSlotKey])

/** A readable name for a light or other object in logs: its own name, or its type and the nearest named ancestor. */
export function describeObject(object: Object3D) {
  if (object.name) {
    return object.name
  }
  let parent = object.parent
  while (parent && !parent.name) {
    parent = parent.parent
  }
  return parent ? `${object.type} in ${parent.name}` : object.type
}

const listTally = (tally: ReadonlyMap<string, number>) => [...tally].map(([name, count]) => (count > 1 ? `${name} ×${count}` : name)).toSorted().join(', ')
const sumTally = (tally: ReadonlyMap<string, number>) => tally.values().reduce((sum, count) => sum + count, 0)
/**
 * The lamps a move switches on and off by the fences the world lights them in, from the fences the player was in, `from`, to those the player is in now, `to`, like a player’s whereabouts before and after a change of rooms, each as {@link describeObject} names it, with a count where several share a name.
 */
export function lampSwitches(scene: Object3D, from: ReadonlyArray<string>, to: ReadonlyArray<string>) {
  const enabled = new Map<string, number>
  const disabled = new Map<string, number>
  for (const light of sceneLights(scene)) {
    const fences = lampOf(light)?.fences
    if (!fences) {
      continue
    }
    const after = fences.some(fence => to.includes(fence))
    if (fences.some(fence => from.includes(fence)) === after) {
      continue
    }
    const tally = after ? enabled : disabled
    const name = describeObject(light)
    tally.set(name, (tally.get(name) ?? 0) + 1)
  }
  return {
    enabled: listTally(enabled),
    enabledCount: sumTally(enabled),
    disabled: listTally(disabled),
    disabledCount: sumTally(disabled),
  }
}

/** Multiplies the intensity of every light, on top of what its owner sets, such as a lighting preset’s lamp gain. Levels replace it while mounted. */
export const lightGain = {current: (_light: Light) => 1}

/** Whether each light’s surroundings let it shine, such as the fences the player is in; a light this rules out gets 0. Levels replace it while mounted. */
export const lightActive = {current: (_light: Light) => true}

/** How dark each light’s shadow falls, where 0 hides it. Applies only to lights that cast shadows. Always full in the game itself; an editor built around it, like the one for its lights, may replace it. */
export const lightShadow = {current: (_light: Light) => 1}

/** the color that leaves every light as its owner made it */
export const noTint = new Color(1, 1, 1)

/**
 * What each light’s color is multiplied by, on top of what its owner sets, such as the mood of a held orb; a hemisphere light’s ground color too. Moods replace it while mounted.
 */
export const lightTint = {current: (_light: Light): Color => noTint}

/** each light color as its owner set it, and as {@link applyLightLevels} last wrote it, by the color object itself, so a hemisphere light keeps its sky and ground apart */
const colors = new WeakMap<Color, {
  base: Color
  written: Color
}>
/**
 * Scales every light by {@link lightGain}, tints it by {@link lightTint}, switches off the ones {@link lightActive} rules out and sets how dark shadows fall by {@link lightShadow}. Call it once per frame after everything else
 * set its lights, so lights that flicker or dim are scaled after their owner set them for this frame. An intensity that differs
 * from what this wrote last frame is a new one from the light’s owner.
 */
export function applyLightLevels(scene: Object3D) {
  for (const light of sceneLights(scene)) {
    // The shadow pool sets its lights from the ones it shades, after this.
    if (isShadowSlot(light)) {
      continue
    }
    let level = levels.get(light)
    if (light.intensity !== level?.written) {
      level = {
        base: light.intensity,
        written: Number.NaN,
      }
      levels.set(light, level)
    }
    light.intensity = lightActive.current(light) ? level.base * lightGain.current(light) : 0
    level.written = light.intensity
    const tint = lightTint.current(light)
    tintColor(light.color, tint)
    const {groundColor} = light as Light & {groundColor?: Color}
    if (groundColor) {
      tintColor(groundColor, tint)
    }
    const {shadow} = light as Light & {shadow?: LightShadow}
    if (light.castShadow && shadow) {
      // Strength 0 keeps the shadow map: switching `castShadow` instead would rebuild every lit material.
      shadow.intensity = lightShadow.current(light)
    }
  }
}

/** Multiplies a light color by `tint`. A color that differs from what this wrote last frame is a new one from the light’s owner. */
function tintColor(color: Color, tint: Color) {
  let entry = colors.get(color)
  if (!entry || !color.equals(entry.written)) {
    if (!entry && tint.equals(noTint)) {
      return
    }
    entry = {
      base: color.clone(),
      written: new Color,
    }
    colors.set(color, entry)
  }
  color.copy(entry.base).multiply(tint)
  entry.written.copy(color)
}
