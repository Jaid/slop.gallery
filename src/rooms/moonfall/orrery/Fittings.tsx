import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'
import {color, mx_noise_float, normalView, positionViewDirection, positionWorld} from 'three/tsl'
import {MeshBasicNodeMaterial} from 'three/webgpu'

import {moonfallTheme} from '#src/lib/gallery/moonfall/palette.ts'
import {visibleDetail} from '#src/lib/materials/filters.ts'

import {fittings} from './fittingGeometry.ts'
import orrery from './index.ts'

/** The four lamps beside Moonfall’s doors and the cornice round its walls. */
export default function Fittings() {
  const glass = useDisposable(useMemo(diffuser, []))
  const parts = useDisposable(useMemo(() => fittings(orrery), []))
  return <group name='moonfall-wall-led'>
    <mesh geometry={parts.body} material={orrery.trim} name='moonfall-ironwork' receiveShadow />
    <mesh geometry={parts.rim} material={orrery.inlay} name='moonfall-inlays' receiveShadow />
    <mesh geometry={parts.glass} material={glass} name='moonfall-diffusers' />
  </group>
}

/** Opal glass, brightest through the full thickness of the tube. */
function diffuser() {
  const material = new MeshBasicNodeMaterial({
    toneMapped: false,
    name: 'Moonfall • opal',
  })
  const thickness = normalView.dot(positionViewDirection).abs().clamp()
  const width = positionWorld.fwidth()
  const frost = mx_noise_float(positionWorld.mul(298)).mul(visibleDetail(width.x.max(width.y).max(width.z), 0.006))
  const light = thickness.mul(1.42).add(0.52).add(frost.mul(0.28))
  material.colorNode = color(moonfallTheme.ledStrip).mul(light).add(thickness.pow(5).mul(0.145))
  return material
}
