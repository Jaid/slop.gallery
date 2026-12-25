import type {FloorFinish} from '#src/lib/materials/base/LaidWoodMaterial.ts'

import Branch from 'branch-component'
import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

import ParquetFloorMaterial from '#src/lib/materials/ParquetFloorMaterial.ts'
import {parquets} from '#src/lib/materials/parquets.ts'
import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'

/** The Vesper’s varnish, glossy enough to mirror the room through a blur, as strongly at grazing angles as looking down. */
const varnish: FloorFinish = {
  roughness: {
    mirrored: 0.2,
    matte: 0.72,
  },
  reflection: {
    strength: 0.2,
    grazingStrength: 0,
    gaussianBlur: 20,
    loss: 0,
  },
}

/** The Vesper’s walnut herringbone, a millimeter over its slabs. */
export default function WoodFloor({width, depth}: {
  depth: number
  width: number
}) {
  const material = useDisposable(useMemo(() => new ParquetFloorMaterial(parquets.walnutHerringbone, graphicsProfile.mirrorReflections, varnish), []))
  const reflection = material.reflectionTarget
  return <mesh name='mona-ribbit-room-wood-floor' position={[0, 0.001, 0]} receiveShadow rotation={[-Math.PI / 2, 0, 0]}>
    <planeGeometry args={[width, depth]} />
    <primitive attach='material' object={material} />
    <Branch if={reflection}><primitive object={reflection!} /></Branch>
  </mesh>
}
