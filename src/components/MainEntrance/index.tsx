import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'
import WoodMaterial from 'wood-materials'

import EntranceGeometry from '#src/lib/gallery/EntranceGeometry.ts'
import LimestoneMaterial from '#src/lib/materials/LimestoneMaterial.ts'
import metal, {metalFinishes} from '#src/lib/materials/metals.ts'
import {woodFinishes} from '#src/lib/materials/woods.ts'

export default function MainEntrance() {
  const geometry = useDisposable(useMemo(() => new EntranceGeometry, []))
  const stone = useDisposable(useMemo(() => new LimestoneMaterial, []))
  const wood = useDisposable(useMemo(() => new WoodMaterial(woodFinishes.entranceWalnut), []))
  // The existing solid north wall remains its collider: there is no unfinished exterior.
  return <group name='lobby-main-entrance' userData={{closed: true}}>
    <mesh castShadow geometry={geometry.leaves} material={wood} name='entrance-walnut-doors' receiveShadow />
    <mesh castShadow geometry={geometry.frame} material={stone} name='entrance-stone-surround' receiveShadow />
    <mesh castShadow geometry={geometry.metal} material={metal(metalFinishes.bronze)} name='entrance-bronze-details' receiveShadow />
  </group>
}
