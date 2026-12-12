import type {Group, Material, Mesh} from 'three/webgpu'

import {expect, test} from 'bun:test'

import {createRef} from 'react'
import {Raycaster, Vector3} from 'three/webgpu'

import ArchitectureMaterials from '../../src/components/Architecture/ArchitectureMaterials.ts'
import WallSurface from '../../src/components/Scene/WallSurface.tsx'
import {openingCasingFronts} from '../../src/lib/gallery/architectureDimensions.ts'
import {wallPosition} from '../../src/lib/placement/wallGeometry.ts'
import gallery from '../../src/worlds/gallery/index.ts'
import {mountPhysics} from './helpers/inertPhysics.tsx'

test('the gallery lines each opening with its own finish, borrowing the actual casing where the two meet', async () => {
  const materials = new ArchitectureMaterials
  const ids = ['banquet-west', 'banquet-north', 'salon-south', 'salon-west', 'vesper-south', 'sienna-north', 'sienna-south', 'sienna-vestibule_north', 'antechamber-west', 'antechamber-west_east', 'lodge-east', 'lodge-west', 'moonfall-north', 'forge-vestibule', 'oculus-north']
  const root = createRef<Group>()
  try {
    await using mounted = await mountPhysics(<group ref={root}>
      {ids.map(id => {
        const wall = gallery.wall(id)!
        return <WallSurface key={id} lining={materials.lining} material={materials.trim(wall)} surfaceMaterial={materials.surface(wall)} wall={wall} />
      })}
    </group>)
    mounted.physics.step(1 / 60)
    root.current!.updateMatrixWorld(true)
    const casing = (id: string) => {
      const {material} = root.current!.getObjectByName(`trim-${id}`) as Mesh
      return Array.isArray(material) ? material[0] : material
    }
    // Aim across the last few centimeters inside the opening at its right jamb, even around the Forge’s bend.
    const check = (id: string, name: string, depth: number, expected: Material) => {
      const wall = gallery.wall(id)!
      const hole = wall.holes!.find(entry => entry.name === name)!
      const u = hole.u + hole.width / 2
      const angle = wall.rotation - (wall.curveRadius ? u / wall.curveRadius : 0)
      const direction = new Vector3(Math.cos(angle), 0, -Math.sin(angle))
      const origin = new Vector3(...wallPosition(wall, u, wall.center[1] + (hole.bottom ?? 0) + 0.63, depth))
      const ray = new Raycaster(origin.addScaledVector(direction, -0.07), direction, 0, 0.14)
      const hits = ray.intersectObject(root.current!.getObjectByName(id)!)
      const label = `${id}/${name} at ${depth}`
      expect(hits.length, label).toBe(1)
      const [hit] = hits
      const {material} = hit.object as Mesh
      const visible = Array.isArray(material) ? material[hit.face!.materialIndex] : material
      expect(visible.uuid, label).toBe(expected.uuid)
    }
    const seam = openingCasingFronts.classic * 0.8
    for (const [id, name, inside, outside] of [
      ['banquet-west', 'lobby', materials.lobbyTrim, materials.calacatta],
      ['salon-south', 'banquet', materials.calacatta, casing('salon-south')],
      ['vesper-south', 'sienna', materials.walnutLining, casing('vesper-south')],
      ['antechamber-west', 'arch', materials.lobbyTrim, casing('antechamber-west')],
    ] as const) {
      check(id, name, seam - 0.001, inside)
      check(id, name, seam + 0.001, outside)
    }
    for (const depth of [0.05, 0.237]) {
      check('banquet-north', 'salon', depth, materials.calacatta)
      check('salon-west', 'lobby_window', depth, materials.lobbyTrim)
      check('antechamber-west_east', 'arch', depth, materials.lobbyTrim)
      check('sienna-north', 'vesper', depth, materials.walnutLining)
      check('sienna-south', 'vestibule', depth, materials.walnutLining)
      check('sienna-vestibule_north', 'sienna', depth, materials.walnutLining)
      check('moonfall-north', 'exhibition', depth, casing('moonfall-north'))
      check('lodge-east', 'bastion', depth, materials.lodge.timber)
      check('forge-vestibule', 'forge', depth, materials.forge.frame)
      check('forge-vestibule', 'bastion', depth, materials.castleStone)
      for (const name of ['west_window', 'gate', 'east_window']) {
        check('oculus-north', name, depth, materials.castleStone)
      }
    }
    const half = openingCasingFronts.classic / 2
    for (const [id, name] of [['lodge-west', 'window'], ['lodge-east', 'east_window']]) {
      check(id, name, half - 0.001, materials.windowReveal)
      check(id, name, half + 0.001, materials.lodge.timber)
    }
  } finally {
    materials.dispose()
  }
}, 30_000)
