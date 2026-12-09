import hsl from 'okhsl'

import Mood from '../base/Mood.ts'
import ChristmasAmbience from './ChristmasAmbience.ts'
import GarlandLights from './GarlandLights.ts'

/** The Christmas Orb’s Christmas Eve: the world glows warm like a room lit by candles and fairy lights, its shadows a deep pine green, while a garland strung with lights hangs out of focus in the corners of the view and Santa’s sleigh circles overhead, its bells jingling and its reindeer touching down now and then for a few strides. */
export default class ChristmasMood extends Mood {
  override readonly ambience = ChristmasAmbience
  /** The lights come on one after another and go out a little more quickly. */
  override readonly fade = {
    in: 2,
    out: 1,
  }
  override readonly fill = {
    color: hsl.integer(60, 50, 85),
    gain: 0.9,
  }
  override readonly grade = {
    shadow: hsl.integer(155, 70, 9),
    midtone: hsl.integer(28, 65, 42),
    highlight: hsl.integer(80, 80, 92),
    strength: 0.4,
  }
  readonly id = 'christmas'
  override readonly lamps = {
    color: hsl.integer(65, 90, 82),
    gain: 1.05,
  }
  override readonly screen = new GarlandLights
  readonly title = 'Christmas Eve'
}
