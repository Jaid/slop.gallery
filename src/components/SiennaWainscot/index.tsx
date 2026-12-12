import type {Wall} from '#src/lib/placement/wallGeometry.ts'

import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'
import WoodMaterial from 'wood-materials'

import WainscotGeometry from '#src/lib/gallery/sienna/WainscotGeometry.ts'
import metal, {metalFinishes} from '#src/lib/materials/metals.ts'
import {woodFinishes} from '#src/lib/materials/woods.ts'

/** Walnut paneling from the baseboard to the chair rail, right up to each arch’s casing. */
export default function SiennaWainscot({walls}: {walls: ReadonlyArray<Wall>}) {
  const geometry = useDisposable(useMemo(() => new WainscotGeometry(walls), [walls]))
  const frame = useDisposable(useMemo(() => new WoodMaterial(woodFinishes.wainscotFrame), []))
  const fields = useDisposable(useMemo(() => new WoodMaterial(woodFinishes.wainscotFields), []))
  return <>
    <mesh castShadow geometry={geometry.frame} material={frame} name='sienna-wainscot-frame' receiveShadow />
    <mesh castShadow geometry={geometry.fields} material={fields} name='sienna-wainscot-panel' receiveShadow />
    <mesh castShadow geometry={geometry.brass} material={metal(metalFinishes.brass)} name='sienna-wainscot-inlay' receiveShadow />
  </>
}
