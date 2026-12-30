import type {SnapshotSubject} from '#src/components/Scene/GrabbableProp.tsx'
import type {KnotLabel} from './layout.ts'
import type {Vec3} from 'math'
import type {Material, Texture} from 'three/webgpu'

import {useFrame} from '@react-three/fiber'
import {CuboidCollider, CylinderCollider} from '@react-three/rapier'
import useDisposable from 'disposable-lifetime/react'
import {knotSign, knotSignId, knotSignParts, knotSignRoundParts} from 'knot-materials/signs.ts'
import hsl from 'okhsl'
import {useEffect, useMemo} from 'react'
import {attribute, texture, uv, vec2} from 'three/tsl'
import {Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, PlaneGeometry} from 'three/webgpu'

import InteractiveObject from '#component/InteractiveObject'
import KnotLabelFace, {KnotLabelFaces} from '#component/KnotLabelFace'
import GrabbableProp, {propObjects} from '#src/components/Scene/GrabbableProp.tsx'
import metal, {metalFinishes} from '#src/lib/materials/metals.ts'
import InstancedPropVisuals from '#src/lib/physics/InstancedPropVisuals.ts'
import {fitCanvasTextureResolution, graphicsProfile, isHeavy} from '#src/lib/rendering/graphicsMode.ts'
import useLoadingElementTexture, {renderElementTexture} from '#src/lib/useLoadingElementTexture.ts'

import {labelAtlasColumns, labelBackground, labelHeight, labelWidth} from './layout.ts'
import createSupportGeometry from './supportGeometry.ts'

const {canvasTextureMipmaps: mipmaps, canvasTextureResolution: resolution} = graphicsProfile

/** a nameplate on its stand: `position` is its plaque’s center, `knotSign.elevation` over the floor its stand rests on, and `rotation` turns it around the vertical */
export type KnotSignPlacement = {
  entry: KnotLabel
  position: Vec3
  rotation: number
}

/**
 * The Knots’ nameplates: one complete face atlas and two instanced batches, faces and physical supports. Each nameplate is a prop of its own, which E activates.
 * `signs` must keep its identity while it stays the same, since a new one draws every face anew.
 */
export default function KnotLabels({signs, onActivate}: {
  onActivate: (entry: KnotSignPlacement['entry']) => void
  signs: ReadonlyArray<KnotSignPlacement>
}) {
  const atlasRows = Math.ceil(signs.length / labelAtlasColumns)
  // Only the flat fallback is owned here; the reflective steel is shared for the page lifetime.
  const flatSupportMaterial = useDisposable(useMemo(() => new MeshBasicNodeMaterial({color: hsl.integer(238, 9, 67)}), []))
  const supportMaterial = isHeavy ? metal(metalFinishes.steel) : flatSupportMaterial
  const resources = useDisposable(useMemo(() => {
    const offsets = new Float32Array(signs.length * 2)
    for (let index = 0; index < signs.length; index++) {
      offsets[index * 2] = index % labelAtlasColumns / labelAtlasColumns
      offsets[index * 2 + 1] = 1 - (Math.floor(index / labelAtlasColumns) + 1) / atlasRows
    }
    const geometry = new PlaneGeometry(knotSign.width, knotSign.height)
    // Separate the only face from its metal backing, not from other face layers.
    geometry.translate(0, 0, 0.0005)
    geometry.rotateX(knotSign.tilt)
    // The face of a single nameplate, for studio snapshots, without the batch’s per-instance atlas offsets.
    const plate = geometry.clone()
    geometry.setAttribute('labelOffset', new InstancedBufferAttribute(offsets, 2))
    const faceMaterial = () => {
      const face = new MeshBasicNodeMaterial({color: labelBackground})
      face.name = 'Knot nameplate material'
      face.toneMapped = false
      face.polygonOffset = true
      face.polygonOffsetFactor = -1
      face.polygonOffsetUnits = -1
      return face
    }
    const material = faceMaterial()
    const faces = new InstancedMesh(geometry, material, signs.length)
    faces.name = 'knot-nameplates'
    const supports = new InstancedMesh(createSupportGeometry(), [], signs.length)
    supports.name = 'knot-nameplate-supports'
    supports.castShadow = true
    supports.receiveShadow = true
    const meshes = [faces, supports]
    const matrix = new Matrix4
    for (const [index, sign] of signs.entries()) {
      matrix.makeRotationY(sign.rotation)
      matrix.setPosition(...sign.position)
      for (const mesh of meshes) {
        mesh.setMatrixAt(index, matrix)
      }
    }
    for (const mesh of meshes) {
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingBox()
      mesh.computeBoundingSphere()
    }
    return {
      faces,
      supports,
      setAtlas(atlas: Texture | null) {
        material.colorNode = atlas ? texture(atlas, uv().mul(vec2(1 / labelAtlasColumns, 1 / atlasRows)).add(attribute('labelOffset', 'vec2'))) : null
        material.needsUpdate = true
      },
      /** the nameplate of the `exhibit` alone, plaque and stand, as the instanced batches draw it, with a texture of its own for its face, as the studio has a device of its own and the atlas lets go of its canvas once it is uploaded */
      async snapshotSubject(exhibit: KnotLabel, stand: Material): Promise<SnapshotSubject> {
        const lettering = await renderElementTexture({
          width: labelWidth,
          height: labelHeight,
          resolution,
          name: `Knot nameplate: ${exhibit.title}`,
          mipmaps,
          retain: false,
          render: () => <KnotLabelFace exhibit={exhibit} />,
        })
        const face = faceMaterial()
        face.colorNode = texture(lettering)
        const object = new Group
        object.add(new Mesh(plate, face), new Mesh(supports.geometry, stand))
        return {
          object,
          dispose() {
            face.dispose()
            lettering.dispose()
          },
        }
      },
      visuals: new InstancedPropVisuals(meshes, signs.map(sign => knotSignId(sign.entry.id))),
      dispose() {
        for (const mesh of meshes) {
          mesh.dispose()
          mesh.geometry.dispose()
        }
        plate.dispose()
        material.dispose()
      },
    }
  }, [atlasRows, signs]))
  const atlasResolution = fitCanvasTextureResolution(resolution, labelAtlasColumns * labelWidth, atlasRows * labelHeight)
  const atlas = useLoadingElementTexture('knot-sign-texture', useMemo(() => ({
    width: labelAtlasColumns * labelWidth,
    height: atlasRows * labelHeight,
    resolution: atlasResolution,
    name: 'Knot nameplate atlas',
    mipmaps,
    retain: false,
    render: () => <KnotLabelFaces exhibits={signs.map(sign => sign.entry)} />,
  }), [atlasResolution, atlasRows, signs]))
  useEffect(() => {
    resources.setAtlas(atlas)
  }, [resources, atlas])
  useFrame(() => resources.visuals.update(id => propObjects.get(id)?.group))
  return <>
    <primitive object={resources.faces} />
    <primitive object={resources.supports}><primitive attach='material' object={supportMaterial} /></primitive>
    {signs.map(({entry, position, rotation}) => <GrabbableProp key={entry.id} id={knotSignId(entry.id)} angularDamping={0.15} colliders={false} friction={0.9} linearDamping={0.1} position={position} restitution={0.1} rotation={[0, rotation, 0]} snapshotSubject={() => resources.snapshotSubject(entry, supportMaterial)} title={`${entry.title} · nameplate`} type='dynamic'>
      {/* Raycast-only copy; visible geometry remains instanced. */}
      <InteractiveObject id={knotSignId(entry.id)} action='Listen' title={`${entry.title} nameplate`} onActivate={() => onActivate(entry)}>
        <mesh dispose={null} geometry={resources.supports.geometry} material={supportMaterial} visible={false} />
      </InteractiveObject>
      {knotSignParts.map(({position: partPosition, rotation: partRotation, size}, index) => <CuboidCollider key={index} args={[size[0] / 2, size[1] / 2, size[2] / 2]} mass={knotSign.plateMass} position={partPosition} rotation={partRotation} />)}
      {knotSignRoundParts.map(({position: partPosition, rotation: partRotation, radius, height: partHeight, mass}, index) => <CylinderCollider key={index} args={[partHeight / 2, radius]} mass={mass} position={partPosition} rotation={partRotation} />)}
    </GrabbableProp>)}
  </>
}
