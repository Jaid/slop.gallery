import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

import CarpetGeometry from './CarpetGeometry.ts'
import garden from './Isfahan.ts'
import Wool from './Wool.ts'

/** The Sienna’s carpet: a madder-red Persian garden round an indigo and ivory medallion, with tasseled ends. */
export default function Carpet() {
  const geometry = useDisposable(useMemo(() => new CarpetGeometry(garden), []))
  const material = useDisposable(useMemo(() => new Wool(garden), []))
  return <mesh geometry={geometry} material={material} name='sienna-carpet' receiveShadow />
}
