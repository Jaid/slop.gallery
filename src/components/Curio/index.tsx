import type {Curio as CurioKind} from '#src/lib/gallery/curios/index.ts'

import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

import Pickup from '#component/Pickup'
import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'

export default function Curio({curio}: {curio: CurioKind}) {
  const model = useDisposable(useMemo(() => curio.createModel(graphicsProfile.curveDetail), [curio]))
  return <Pickup item={curio} model={model} position={curio.position} rotation={curio.rotation} />
}
