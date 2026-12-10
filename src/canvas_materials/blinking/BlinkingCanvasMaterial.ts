import type {CanvasSize} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {CanvasParameters} from '../lib/shaderParameters.ts'
import type {Texture} from 'three/webgpu'

import {MeshBasicNodeMaterial} from 'three/webgpu'

import CanvasMaterial from '../base/CanvasMaterial.ts'
import blinkingLights from './blinkingLights.ts'
import {readingSettings} from './lightMap.ts'
import paintBlinking from './paintBlinking.ts'

/** the beats per minute the lights blink to, one string lit per beat */
const tempo = 45

/**
 * The Christmas Orb’s: the picture flat and unlit, like a work without a canvas material, its fairy lights blinking. The image model paints the picture with every bulb switched off and draws a light map along with it, every bulb in the color and brightness of its light, which the work keeps (`Portrait.lightMap`); the bulbs blink in two strings taking turns, neighbors along a string in different ones.
 * A work on it without a light map, or with one too few of whose bulbs agree with the picture, shows flat. The lights are a layer of their own (`paintBlinking`), which another canvas material could switch on over its own finish as well.
 */
export default class BlinkingCanvasMaterial extends CanvasMaterial {
  /** how white a lit bulb burns at its heart, as if overexposed: 1 burns just the heart itself fully white, more widens the white core, 0 keeps the whole bulb the color of its light */
  readonly burn = 1
  /** how far from a lit bulb’s heart toward its edge the white reaches, as a share of the way */
  readonly burnReach = 0.7
  override readonly description = 'The picture flat and unlit, its painted fairy lights switching on and off in two strings taking turns, each lit bulb shining in its own color, burning white at its heart and glowing round it.'
  /** how far beyond its edge the glow of a lit bulb reaches, in radii of the bulb */
  readonly glowRange = 5
  /** how bright the glow of a lit bulb is right at its edge, as a share of the bulb’s light */
  readonly glowStrength = 0.5
  /** the seconds from string A lighting up to its next lighting up: a beat for each string */
  readonly period = 2 * 60 / tempo
  /** how brightly a lit bulb shines, in multiples of the light the light map drew for it */
  readonly shine = 2
  /** how gently one string hands over to the other, 0 for a hard switch, 1 for a sine */
  readonly softness = 1 / 3
  override readonly title = 'Blinking'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'time',
        description: `two strings of bulbs take turns, each lit for a beat at ${tempo} beats a minute`,
      },
      {
        base: 'texture',
        description: `RGB shown flat, its bulbs as painted switched off; the light map it came with lights them, ${this.shine} times their color over the picture, burnt white toward their hearts and glowing up to ${this.glowRange} radii round them, once at least ${Math.round(readingSettings.agreement * 100)}% of its bulbs run along the picture’s outlines`,
      },
    ]
  }

  createMaterial(map: Texture, _size: CanvasSize, _parameters?: CanvasParameters, lightMap?: Blob) {
    const material = new MeshBasicNodeMaterial({
      map,
      toneMapped: false,
    })
    const lights = blinkingLights(map, lightMap)
    material.addEventListener('dispose', () => lights.dispose())
    paintBlinking(material, lights, this)
    return material
  }
}
