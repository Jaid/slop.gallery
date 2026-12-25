import type {FloorOrigin} from '#src/lib/materials/floors/layout.ts'
import type {parquets} from '#src/lib/materials/parquets.ts'
import type {FloorSize} from '../base/Room.ts'
import type {Material, Object3D} from 'three/webgpu'

/** the floor’s finish, with its mirror if it has one */
export type StudioFloorFinish = {
  dispose: () => void
  material: Material & {reflectionTarget?: Object3D | null}
}
/** what a floor’s finish is made for */
export type StudioFloorOptions = {
  /** how sharply textures show at grazing angles, the graphics profile’s */
  anisotropy: number
  /** the middle of the floor plan, in world meters */
  center: readonly [x: number, z: number]
  /** whether the floor mirrors the room, the graphics profile’s */
  reflections: boolean
  size: FloorSize
}

/** The north-western corner of the floor plan, where the floor’s tiles start whole. */
export const northWest = ({center: [x, z], size: [width, depth]}: StudioFloorOptions) => [x - width / 2, z - depth / 2] as const

export const floor = (material: StudioFloorFinish['material']): StudioFloorFinish => ({
  material,
  dispose: () => material.dispose(),
})

const center = (options: StudioFloorOptions) => options.center
const world = (): FloorOrigin => [0, 0]
/** Load only the chosen shader, then make an independently owned surface for each floor plan. */
function study(title: string, origin: (options: StudioFloorOptions) => FloorOrigin, source: () => Promise<{default: new (at: FloorOrigin, reflections: boolean) => StudioFloorFinish['material']}>) {
  return {
    title,
    async load() {
      const {default: Material} = await source()
      return (options: StudioFloorOptions) => floor(new Material(origin(options), options.reflections))
    },
  }
}
/** One of the parquets, laid out from the middle of the floor. */
function parquet(title: string, id: keyof typeof parquets) {
  return {
    title,
    async load() {
      const [{default: ParquetFloorMaterial}, {laidFrom, parquets}] = await Promise.all([import('#src/lib/materials/ParquetFloorMaterial.ts'), import('#src/lib/materials/parquets.ts')])
      return (options: StudioFloorOptions) => {
        const material = new ParquetFloorMaterial(laidFrom(center(options), parquets[id]), options.reflections)
        material.name = title
        return floor(material)
      }
    },
  }
}

/** New finishes live in the Studio pool, not in any Gallery room. Keep one lazy entry per material. */
export const studioFloorStudies = {
  treadplate: study('Blued steel tread plate', northWest, () => import('#src/lib/materials/floors/TreadPlateFloorMaterial.ts')),
  onyx: study('Bookmatched green onyx', center, () => import('#src/lib/materials/floors/OnyxFloorMaterial.ts')),
  'fan-setts': study('Fan-laid porphyry', northWest, () => import('#src/lib/materials/floors/FanSettFloorMaterial.ts')),
  'encaustic-rosettes': study('Encaustic rosettes', northWest, () => import('#src/lib/materials/floors/EncausticRosetteFloorMaterial.ts')),
  versailles: study('Versailles parquet', northWest, () => import('#src/lib/materials/floors/VersaillesFloorMaterial.ts')),
  ammonite: study('Ammonite limestone', northWest, () => import('#src/lib/materials/floors/AmmoniteFloorMaterial.ts')),
  copperplate: study('Verdigris treadplate', northWest, () => import('#src/lib/materials/floors/CopperplateFloorMaterial.ts')),
  'celadon-zellige': study('Celadon zellige', northWest, () => import('#src/lib/materials/floors/CeladonZelligeMaterial.ts')),
  'sisal-basketweave': study('Sisal basketweave', northWest, () => import('#src/lib/materials/floors/SisalBasketweaveMaterial.ts')),
  cotto: study('Hexagonal cotto', world, () => import('#src/lib/materials/floors/CottoFloorMaterial.ts')),
  'encaustic-star': study('Encaustic star cement', northWest, () => import('#src/lib/materials/floors/EncausticStarFloorMaterial.ts')),
  cork: study('Waxed cork', northWest, () => import('#src/lib/materials/floors/CorkFloorMaterial.ts')),
}

/** Parquets of the shared wood, which run one shader between them, whichever the Studio lays, and the gallery’s own parquet floors with them. */
export const studioParquets = {
  'chevron-oak': parquet('Smoked oak chevron', 'smokedChevron'),
  'walnut-herringbone': parquet('Walnut herringbone', 'walnutHerringbone'),
  'oak-basketweave': parquet('Oak basketweave', 'oakBasketweave'),
  'end-grain': parquet('End-grain blocks', 'workshopBlocks'),
}
