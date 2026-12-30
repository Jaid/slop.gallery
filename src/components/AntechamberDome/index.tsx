import useDisposable from 'disposable-lifetime/react'
import {useMemo} from 'react'

import dome from '#src/lib/gallery/antechamberDome.ts'
import metal, {metalFinishes} from '#src/lib/materials/metals.ts'

import {enamel, flashedGlass} from './finishes.ts'
import garden from './garden/index.ts'
import Vault from './Vault.ts'

/** The Antechamber’s ceiling, around its center: a flat slab like the other rooms’, opened up into a fluted dome of painted faience, with twelve flower windows and a petaled brass cupola at its crown. */
export default function AntechamberDome({size}: {size: readonly [number, number]}) {
  const parts = useDisposable(useMemo(() => make(size), [size]))
  return <group name='antechamber-dome' position={[0, dome.springY, 0]}>
    <mesh castShadow geometry={parts.shell} material={parts.painting} name='antechamber-dome-shell' receiveShadow />
    <mesh castShadow geometry={parts.brass} material={metal(metalFinishes.brass)} name='antechamber-dome-brass' receiveShadow />
    <mesh castShadow geometry={parts.glass} material={parts.panes} name='antechamber-dome-glass' />
  </group>
}

function make(size: readonly [number, number]) {
  const vault = new Vault(garden)
  vault.slab(size)
  garden.build(vault)
  const shell = vault.plaster.finish()
  const glass = vault.panes.finish()
  const brass = vault.brass.finish()
  const painting = enamel(garden)
  const panes = flashedGlass(garden)
  return {
    shell,
    glass,
    brass,
    painting,
    panes,
    dispose() {
      shell.dispose()
      glass.dispose()
      brass.dispose()
      painting.dispose()
      panes.dispose()
    },
  }
}
