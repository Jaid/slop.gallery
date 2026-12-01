import {RigidBody, TrimeshCollider} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import hsl from 'okhsl'
import {useMemo} from 'react'
import {atan, color, mix, positionGeometry} from 'three/tsl'
import {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {colliderGeometry} from '#src/lib/gallery/architecture.ts'
import {banquetPlates, banquetTable, plateWellHeight} from '#src/lib/gallery/banquet.ts'
import latticeGeometry from '#src/lib/gallery/curios/lattice.ts'
import {line} from '#src/lib/materials/filters.ts'
import {studioEnvironment} from '#src/lib/materials/metal.ts'
import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'

/** Where the rim rises from the plate’s flat well, as a fraction of its radius. */
const wellRadius = 0.75

/** Fixed china in the Banquet’s frame. The collider shares the well and raised lip of the visible profile but omits the underside and uses fewer sides. */
export default function BanquetPlates() {
  const geometry = useDisposable(useMemo(() => china(64 * graphicsProfile.curveDetail), []))
  const material = useDisposable(useMemo(underglaze, []))
  const collision = useMemo(() => {
    const surface = china(24, true)
    const args = colliderGeometry(surface)
    surface.dispose()
    return args
  }, [])
  return <RigidBody colliders={false} name='banquet-plates' position={[0, banquetTable.height, 0]} type='fixed'>
    {Object.entries(banquetPlates).map(([id, {center: [x, z], radii: [rx, rz]}]) => <group key={id} position={[x, 0, z]}>
      <TrimeshCollider args={collision} scale={[rx, 1, rz]} />
      <mesh castShadow geometry={geometry} material={material} name={`banquet-plate-${id}`} receiveShadow scale={[rx, 1, rz]} />
    </group>)}
  </RigidBody>
}

/** A single profile for the whole service, scaled in plan only. The foot, lip and hollow under the well turn back in under the painted face. */
function china(around: number, collision = false) {
  const well = [wellRadius, plateWellHeight] as const
  const lip = [1, 0.028] as const
  const profile = collision ? [well, lip, [1, 0.023]] : [well, [0.79, 0.014], [0.93, 0.025], [0.985, 0.029], lip, [0.998, 0.025], [0.96, 0.021], [0.75, 0.007], [0.62, 0.005], [0.61, 0], [0.57, 0], [0.56, 0.005]]
  return latticeGeometry(profile.map(([r, y]) => Array.from({length: around}, (_, i) => {
    const a = i * 2 * Math.PI / around
    return {position: [r * Math.sin(a), y, r * Math.cos(a)]}
  })), {
    start: {position: [0, plateWellHeight, 0]},
    ...collision ? {} : {end: {position: [0, 0.005, 0]}},
  })
}
/** Cobalt scallops under a clear ivory glaze, a gilt hairline along either side. The pattern follows the rim of the oval platters as well as the round plates. */
function underglaze() {
  const material = new MeshPhysicalNodeMaterial({
    roughness: 0.22,
    clearcoat: 0.6,
    clearcoatRoughness: 0.14,
    envMap: studioEnvironment,
    envMapIntensity: 0.58,
  })
  const p = positionGeometry.xz
  const r = p.length()
  const scallop = atan(p.y, p.x).mul(24).cos()
  const band = line(r.sub(scallop.mul(0.018).add(0.916)), 0.021).max(line(r.sub(0.961), 0.006))
  const gold = line(r.sub(0.983), 0.009).max(line(r.sub(0.834), 0.004))
  material.colorNode = mix(mix(color(hsl.integer(88, 21, 94)), color(hsl.integer(252, 68, 36)), band), color(hsl.integer(80, 83, 67)), gold)
  material.metalnessNode = gold.mul(0.48)
  return material
}
