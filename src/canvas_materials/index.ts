import type CanvasMaterial from './base/CanvasMaterial.ts'
import type {CanvasMaterialId} from './lib/canvasMaterialIds.ts'

import AzulejoCanvasMaterial from './azulejo/AzulejoCanvasMaterial.ts'
import BarytaCanvasMaterial from './baryta/BarytaCanvasMaterial.ts'
import BlinkingCanvasMaterial from './blinking/BlinkingCanvasMaterial.ts'
import CraquelureCanvasMaterial from './craquelure/CraquelureCanvasMaterial.ts'
import DiamondDustCanvasMaterial from './diamond-dust/DiamondDustCanvasMaterial.ts'
import EctoplasmCanvasMaterial from './ectoplasm/EctoplasmCanvasMaterial.ts'
import GuillocheCanvasMaterial from './guilloche/GuillocheCanvasMaterial.ts'
import HauntedCanvasMaterial from './haunted/HauntedCanvasMaterial.ts'
import ImpastoCanvasMaterial from './impasto/ImpastoCanvasMaterial.ts'
import IntaglioRareCanvasMaterial from './intaglio-rare/IntaglioRareCanvasMaterial.ts'
import IsogiltCanvasMaterial from './isogilt/IsogiltCanvasMaterial.ts'
import LinenCanvasMaterial from './linen/LinenCanvasMaterial.ts'
import LinseedCanvasMaterial from './linseed/LinseedCanvasMaterial.ts'
import MarquetryCanvasMaterial from './marquetry/MarquetryCanvasMaterial.ts'
import MoireCanvasMaterial from './moire/MoireCanvasMaterial.ts'
import NacreCanvasMaterial from './nacre/NacreCanvasMaterial.ts'
import PrismSweepCanvasMaterial from './prism-sweep/PrismSweepCanvasMaterial.ts'
import RagCanvasMaterial from './rag/RagCanvasMaterial.ts'
import RepousseCanvasMaterial from './repousse/RepousseCanvasMaterial.ts'
import SilverplateCanvasMaterial from './silverplate/SilverplateCanvasMaterial.ts'
import SnowCrustCanvasMaterial from './snow-crust/SnowCrustCanvasMaterial.ts'
import SpiritPlateCanvasMaterial from './spirit-plate/SpiritPlateCanvasMaterial.ts'
import TrichromeCanvasMaterial from './trichrome/TrichromeCanvasMaterial.ts'
import VerdigrisCanvasMaterial from './verdigris/VerdigrisCanvasMaterial.ts'
import WaxCanvasMaterial from './wax/WaxCanvasMaterial.ts'

/** every canvas material there is by its id */
export const canvasMaterials = {
  linen: new LinenCanvasMaterial,
  impasto: new ImpastoCanvasMaterial,
  nacre: new NacreCanvasMaterial,
  rag: new RagCanvasMaterial,
  wax: new WaxCanvasMaterial,
  baryta: new BarytaCanvasMaterial,
  moire: new MoireCanvasMaterial,
  silverplate: new SilverplateCanvasMaterial,
  trichrome: new TrichromeCanvasMaterial,
  isogilt: new IsogiltCanvasMaterial,
  'prism-sweep': new PrismSweepCanvasMaterial,
  'intaglio-rare': new IntaglioRareCanvasMaterial,
  craquelure: new CraquelureCanvasMaterial,
  azulejo: new AzulejoCanvasMaterial,
  guilloche: new GuillocheCanvasMaterial,
  'diamond-dust': new DiamondDustCanvasMaterial,
  repousse: new RepousseCanvasMaterial,
  marquetry: new MarquetryCanvasMaterial,
  verdigris: new VerdigrisCanvasMaterial,
  linseed: new LinseedCanvasMaterial,
  ectoplasm: new EctoplasmCanvasMaterial,
  'spirit-plate': new SpiritPlateCanvasMaterial,
  'snow-crust': new SnowCrustCanvasMaterial,
  blinking: new BlinkingCanvasMaterial,
  haunted: new HauntedCanvasMaterial,
} as const satisfies Record<CanvasMaterialId, CanvasMaterial>

export type {CanvasMaterialId} from './lib/canvasMaterialIds.ts'
