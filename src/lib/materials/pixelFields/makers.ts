import faience from '#src/components/AntechamberDome/garden/faience.ts'
import burnishing from '#src/components/IronTable/burnishing.ts'
import witnessMarks from '#src/components/IronTable/witnessMarks.ts'
import faults from '#src/components/MoonfallCrater/faults.ts'
import grain from '#src/components/MoonfallCrater/grain.ts'
import stone from '#src/components/Scene/stone.ts'
import tooth from '#src/rooms/moonfall/orrery/tooth.ts'

import calcite from '../antechamber/calcite.ts'
import mineral from '../antechamber/mineral.ts'
import trowel from '../antechamber/trowel.ts'
import quarry from '../bastion/quarry.ts'
import floatMarks from '../corridor/floatMarks.ts'
import toolMarks from '../forge/floor/toolMarks.ts'
import fractures from '../lobby/fractures.ts'
import mica from '../lobby/mica.ts'
import fireweed from '../lodge/fireweed.ts'
import {oakStock, oakWear} from '../lodge/oak.ts'
import mineralNoise from '../oculus/mineralNoise.ts'
import brushwork from '../salon/brushwork.ts'
import palmette from '../salon/palmette.ts'
import velvetDie from '../sienna/velvetDie.ts'
import limeAndLeaf from '../vesper/limeAndLeaf.ts'
import waterleaf from '../vesper/waterleaf.ts'

/** What makes the pixels of every field a worker is asked for, row by row from v = 0, see {@link pixelField}. */
const makers = {
  brushwork,
  burnishing,
  calcite,
  faience,
  faults,
  fireweed,
  floatMarks,
  fractures,
  grain,
  limeAndLeaf,
  mica,
  mineral,
  mineralNoise,
  oakStock,
  oakWear,
  palmette,
  quarry,
  stone,
  toolMarks,
  tooth,
  trowel,
  velvetDie,
  waterleaf,
  witnessMarks,
} satisfies Record<string, () => Uint8Array<ArrayBuffer>>
export type PixelFieldName = keyof typeof makers

export default makers
