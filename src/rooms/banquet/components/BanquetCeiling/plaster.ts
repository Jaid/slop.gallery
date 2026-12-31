import hsl from 'okhsl'

import Lining, {ceiling, panes} from './Lining.ts'

const cream = hsl.integer(93, 24, 88)
const chalk = 0xFB_F6_EB
const hollow = 0xBA_A9_93
const shade = 0x90_7B_66
/** how far the profile along the walls reaches into the room, where the plain field begins */
export const shoulder = 0.71

/** The plaster as it was run: a cove up from the gilt cornice of the walls into a field of cream, and a raised bed round each pane. */
export default function plaster() {
  const lining = new Lining
  const field = lining.run(ceiling, [
    [0, 0, shade],
    [0.105, 0, shade],
    [0.31, 0.299, shade],
    [0.325, 0.274, hollow],
    [0.358, 0.274, chalk],
    [0.364, 0.266, cream],
    [0.364, 0.243, hollow],
    [0.372, 0.239, cream],
    [0.387, 0.233, chalk],
    [0.394, 0.224, chalk],
    [0.394, 0.213, hollow],
    [0.382, 0.203, hollow],
    [0.387, 0.18, cream],
    [0.397, 0.151, cream],
    [0.413, 0.126, cream],
    [0.436, 0.101, cream],
    [0.465, 0.084, cream],
    [0.498, 0.073, chalk],
    [0.532, 0.069, hollow],
    [0.535, 0.056, shade],
    [0.546, 0.056, cream],
    [0.55, 0.067, chalk],
    [0.56, 0.072, chalk],
    [0.574, 0.067, cream],
    [0.58, 0.054, hollow],
    [0.58, 0.039, cream],
    [0.665, 0.039, chalk],
    [0.676, 0.03, cream],
    [0.68, 0.014, hollow],
    [0.694, 0.014, shade],
    [shoulder, 0],
  ])
  for (const pane of panes) {
    lining.run(pane, [
      [-0.204, -0.003, hollow],
      [-0.199, 0.009, chalk],
      [-0.185, 0.016, cream],
      [-0.17, 0.013, hollow],
      [-0.162, 0.008, cream],
      [-0.135, 0.008, chalk],
      [-0.104, 0.015, cream],
      [-0.081, 0.033, chalk],
      [-0.072, 0.052, chalk],
      [-0.064, 0.057, cream],
      [-0.043, 0.057, hollow],
      [-0.035, 0.049, shade],
      [-0.032, 0.033, shade],
      [0.013, 0.033],
    ])
  }
  lining.face(field, cream)
  return lining.finish()
}
