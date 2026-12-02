import type {Texture} from 'three/webgpu'

import {CuboidCollider, RigidBody} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import hsl from 'okhsl'
import {useMemo} from 'react'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import MeshSurfaceCollider from '#component/MeshSurfaceCollider'
import SolarStairFlight, {solarStairCeiling, solarStairStone} from '#component/SolarStairFlight'
import Box from '#src/components/Scene/primitives.tsx'
import StaticBatch from '#src/components/Scene/StaticBatch.tsx'
import {antechamberLanding} from '#src/lib/gallery/antechamber.ts'
import {colliderGeometry} from '#src/lib/gallery/architecture.ts'
import floorSlabGeometry from '#src/lib/gallery/floorSlabGeometry.ts'
import {hallway, hallwaySlabs, hallwayStairs} from '#src/lib/gallery/hallway.ts'
import PlankMaterial from '#src/lib/materials/PlankMaterial.ts'

import lamps from '../../lamps.ts'

const bronze = hsl.integer(68, 34, 28)
const opal = hsl.integer(78, 40, 96)
const [originX, deckY, originZ] = hallway.origin
const {center: [x, z], size: [width, depth], floorY: landingY, height} = antechamberLanding
const landingCenter = [x, landingY - hallwaySlabs.landing / 2, z] as const
const roofCenter = [x, landingY + height, z] as const
const roofBottom = deckY + hallway.height - hallway.roofThickness / 2

/** The roof and wood floor share the L-shaped plan; the two level landings meet the stairs without a raised sill. */
export default function HallwayRoom({stone}: {stone: Texture}) {
  const surfaces = useDisposable(useMemo(() => {
    const floor = floorSlabGeometry(hallway.deck.outline, deckY - hallwaySlabs.deck, hallwaySlabs.deck)
    const roof = floorSlabGeometry(hallway.deck.outline, roofBottom, hallway.roofThickness)
    const boards = new PlankMaterial({
      axis: 'z',
      width: 0.14,
      length: [1.4, 2.8],
      figure: {
        meander: 4,
        rings: 105,
      },
      knots: 0.18,
      bevel: 0.003,
      seam: 0.0025,
      seed: 319,
      roughness: 0.56,
      envMapIntensity: 0.55,
      colors: {
        dark: hsl.integer(61, 31, 52),
        light: hsl.integer(70, 33, 72),
        seam: hsl.integer(56, 32, 29),
        ring: hsl.integer(61, 35, 44),
      },
    })
    const plaster = new MeshStandardNodeMaterial({
      color: solarStairCeiling,
      roughness: 0.77,
    })
    return {
      floor,
      roof,
      boards,
      plaster,
      floorCollision: colliderGeometry(floor),
      roofCollision: colliderGeometry(roof),
      dispose() {
        floor.dispose()
        roof.dispose()
        boards.dispose()
        plaster.dispose()
      },
    }
  }, []))
  return <StaticBatch name='hallway-shell'>
    <RigidBody colliders={false} type='fixed'>
      <MeshSurfaceCollider args={surfaces.floorCollision} />
      <MeshSurfaceCollider args={surfaces.roofCollision} />
      <mesh castShadow geometry={surfaces.floor} material={surfaces.boards} name='hallway-floor' receiveShadow />
      <mesh castShadow geometry={surfaces.roof} material={surfaces.plaster} name='hallway-ceiling' receiveShadow />
      <CuboidCollider args={[width / 2, hallwaySlabs.landing / 2, depth / 2]} position={landingCenter} />
      <CuboidCollider args={[width / 2, hallway.roofThickness / 2, depth / 2]} position={roofCenter} />
      <Box color={solarStairStone} map={stone} name='hallway-landing' position={landingCenter} size={[width, hallwaySlabs.landing, depth]} />
      <Box color={solarStairCeiling} name='hallway-landing-ceiling' position={roofCenter} size={[width, hallway.roofThickness, depth]} />
    </RigidBody>
    <SolarStairFlight flight={hallwayStairs} stone={stone} />
    {Object.entries(lamps).map(([id, {position: [lx, ly, lz]}]) => <group key={id} position={[lx + originX, ly + deckY + 0.18, lz + originZ]} rotation-y={id === 'stair_head' ? Math.PI / 2 : 0}>
      <Box color={bronze} metalness={0.45} position-y={0.018} size={[0.42, 0.094, 1.02]} />
      {[-0.31, 0, 0.31].map(offset => <mesh key={offset} position={[0, -0.054, offset]}><boxGeometry args={[0.33, 0.054, 0.285]} /><meshStandardNodeMaterial color={opal} emissive={opal} emissiveIntensity={0.85} roughness={0.4} /></mesh>)}
    </group>)}
  </StaticBatch>
}
