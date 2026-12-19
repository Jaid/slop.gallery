import type {FieldAmounts} from '../base/CanvasMaterial.ts'
import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {ImageMaps} from '../lib/imageMaps.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {christmasBlink} from '#src/lib/materials/christmasBlink.ts'

import {influenceBases} from '../lib/influence.ts'
import SnowCrustCanvasMaterial from '../snow-crust/SnowCrustCanvasMaterial.ts'
import blinkingLights from './blinkingLights.ts'
import {readingSettings} from './lightMap.ts'
import paintBlinking from './paintBlinking.ts'

/**
 * The Christmas Orb’s: the Frost Orb’s snow crust, whose snow stands in relief crusted with glinting ice, with the picture’s fairy lights blinking over it. The image model paints the picture with every bulb switched off and draws a light map along with it, every bulb in the color and brightness of its light, which the work keeps (`light` of `Portrait.maps`); the bulbs blink in two strings taking turns, neighbors along a string in different ones.
 * A work on it without a light map, or with one too few of whose bulbs agree with the picture, shows the snow crust alone. The lights are a layer of their own (`paintBlinking`) over whatever the snow crust shows, light the work emits, which the room’s light doesn’t dim.
 */
export default class BlinkingCanvasMaterial extends SnowCrustCanvasMaterial {
  /** how white a lit bulb burns at its heart, as if overexposed: 1 burns just the heart itself fully white, more widens the white core, 0 keeps the whole bulb the color of its light */
  readonly burn = 1
  /** how far from a lit bulb’s heart toward its edge the white reaches, as a share of the way */
  readonly burnReach = 0.7
  override readonly description = 'The Frost Orb’s snow crust, the snow of the picture in relief with glinting ice plates, while its painted fairy lights switch on and off in two strings taking turns, each lit bulb shining in its own color, burning white at its heart and glowing round it.'
  /** how far beyond its edge the glow of a lit bulb reaches, in radii of the bulb */
  readonly glowRange = 5
  /** how bright the glow of a lit bulb is right at its edge, as a share of the bulb’s light */
  readonly glowStrength = 0.5
  /** how brightly a lit bulb shines, in multiples of the light the light map drew for it */
  readonly shine = 2
  /** how gently one string hands over to the other, 0 for a hard switch, 1 for a sine */
  readonly softness = christmasBlink.softness
  /** the beats per minute the lights blink to, one string lit per beat */
  readonly tempo = christmasBlink.tempo
  override readonly title = 'Blinking'

  /** the snow crust’s, with the clock the lights blink along and the light map they come from */
  override get influences(): ReadonlyArray<Influence> {
    const lights: Partial<Record<Influence['base'], Influence>> = {
      time: {
        base: 'time',
        description: `two strings of bulbs take turns, each lit for a beat at ${this.tempo} beats a minute`,
      },
    }
    const finish = super.influences
    const texture = finish.find(influence => influence.base === 'texture')
    lights.texture = {
      base: 'texture',
      description: `${texture?.description ?? 'RGB'}; the light map it came with lights its bulbs, ${this.shine} times their color over the picture, burnt white toward their hearts and glowing up to ${this.glowRange} radii round them, once at least ${Math.round(readingSettings.agreement * 100)}% of its bulbs run along the picture’s outlines`,
    }
    return influenceBases.flatMap(base => lights[base] ?? finish.filter(influence => influence.base === base))
  }

  /** the seconds from string A lighting up to its next lighting up: a beat for each string */
  get period() {
    return christmasBlink.period
  }

  /** Lights the bulbs of the light map the work’s image came with, if any, over the snow crust. */
  protected override paintOver(material: MeshPhysicalNodeMaterial, {map}: CanvasSurface, _fields: FieldAmounts<this>, {light}: ImageMaps) {
    const lights = blinkingLights(map, light)
    material.addEventListener('dispose', () => lights.dispose())
    this.awaiting(material, lights.ready)
    paintBlinking(material, lights, this)
  }
}
