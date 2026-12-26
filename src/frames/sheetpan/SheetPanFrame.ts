import type {CookieDesign, CookieId} from '../lib/cookies/designs.ts'

import hsl from 'okhsl'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import CookieMaterial from '../lib/cookies/CookieMaterial.ts'
import {bits, laidOut, strewn} from '../lib/cookies/cookies.ts'
import {cutters, simplified} from '../lib/cookies/cutters.ts'
import {designs} from '../lib/cookies/designs.ts'
import SprinkleMaterial from '../lib/cookies/SprinkleMaterial.ts'
import {assembleFrame, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import drying from './drying.ts'
import OldAluminum from './OldAluminum.ts'
import {beadReach, floor, foot, panSection, panSweep, reach, round} from './pan.ts'

const imageDepth = -0.06
const ids: ReadonlyArray<CookieId> = ['redGarlandTree', 'yellowGarlandTree', 'sugaredTree', 'stringedTree', 'baubleTree', 'redBauble', 'yellowBauble', 'greenBauble', 'yellowBell', 'greenBell', 'stripedBell', 'redBell', 'yellowStar', 'redStar', 'whiteStar', 'blueStar', 'partyStar', 'goldenStar', 'blueFlake', 'whiteFlake', 'whiteCane', 'redCane', 'stripedCane', 'redHatSnowman', 'redScarfSnowman', 'redScarfGoose', 'greenScarfGoose', 'dottedHeart', 'nestedHeart', 'stocking', 'mitten', 'wreath']
const cookies = ids.map(id => designs[id])
/** how finely the cookies are cut: as finely as a full pan of the picture’s size has room for */
const cuts = [0.09, 0.17, 0.32]
const trianglesOf = (detail: number, {cutter}: CookieDesign) => 5 * simplified(cutters[cutter], detail).length - 2
/** how many sprinkles rolled off */
const spilled = 48
/** The block it hangs by, far enough behind the rim to stay in its shade. */
const block = FrameProfile.from([-0.004, imageDepth])
  .line(-0.004, floor - 0.0004)
  .line(0.004, floor - 0.0016)
  .line(0.084, floor - 0.0016)
  .line(0.084, frameBack)
  .line(-0.004, frameBack)

/** The sheet pan nobody would dare to throw away, with iced cookies drying side by side round the picture. */
export default class SheetPanFrame extends PortraitFrame {
  override readonly description = 'Cookies drying on an old aluminum sheet pan. The whole family iced them, so on some of them the lines are straight and on others the icing ran over the edge. Decades of butter have burned into the pan’s corners, and no sponge has ever got the brown specks off its rim. Nobody would dare to throw it away, as nothing has ever stuck to it.'
  override readonly front = -0.0289
  override readonly imageDepth = imageDepth
  override readonly impactSound = 'heavy'
  override readonly reach = reach
  override readonly tint = hsl.integer(80, 8, 66)
  override readonly title = 'The old sheet pan'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const [x, y] = [width / 2, height / 2]
    const detail = frameDetail(budget, 3)
    const backing = sweepProfile(block, x, y)
    const plain = panSweep(x, y, panSection())
    // Laid out by what the standard mesh has room for, whatever this one is cut like.
    const allowance = frameTriangleBudget - 8 * spilled - [plain, ...backing.values()].reduce((sum, part) => sum + part.getAttribute('position').count / 3, 0)
    const spots = drying(cookies, {
      half: [x, y],
      height: floor + 0.0003,
      inner: beadReach + 0.0015,
      outer: foot + 0.0015,
      round: round + 0.0015,
    }, {
      allowance,
      cost: design => trianglesOf(cuts.at(-1)!, cookies[design]),
      gap: 0.0055,
      size: 0.114,
    })
    const cut = cuts.find(candidate => spots.reduce((sum, {design}) => sum + trianglesOf(candidate, cookies[design]), 0) <= allowance)!
    return assembleFrame([
      ...backing,
      [0, detail > 1 ? panSweep(x, y, panSection(detail), detail) : plain],
      [1, laidOut(cookies, spots, detail > 1 ? 0.002 : cut)],
      [2, bits(0.0056, 0.0021, strewn(x, y, spilled, 0.012, foot - 0.003, () => floor + 0.0011))],
    ])
  }

  protected override createMaterials() {
    return [new OldAluminum(panSection()), new CookieMaterial(ids), new SprinkleMaterial]
  }
}
