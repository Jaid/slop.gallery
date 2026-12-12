import type {PickupShape} from '#src/lib/gallery/pickups/Pickup.ts'
import type {Vec3} from '../../types.ts'

import hsl from 'okhsl'
import {color, mix, mx_noise_float, positionLocal} from 'three/tsl'
import {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {PickupModel} from '#src/lib/gallery/pickups/Pickup.ts'

import {studioEnvironment} from '../../../materials/studio.ts'
import {machineBody} from '../../alchemy/alchemyMachine.ts'
import Curio from '../base/Curio.ts'
import BowlerGeometry from './BowlerGeometry.ts'

/** A felt bowler resting on the alchemy chest until someone picks it up. */
export default class Bowler extends Curio {
  readonly id = 'bowler-hat'
  readonly mass = 0.25
  readonly position: Vec3 = [machineBody.center[0], machineBody.size[1] + 0.002, machineBody.center[1] - 0.08]
  readonly reach = 0.4
  readonly room = 'forge'
  // the brim it rests on, as wide as it is along the oval, and the rounded crown on it
  readonly shapes: ReadonlyArray<PickupShape> = [{
    border: 0.008,
    height: 0.022,
    kind: 'cylinder',
    position: [0, 0.011, 0],
    radius: 0.21,
  }, {
    border: 0.06,
    height: 0.227,
    kind: 'cylinder',
    position: [0, 0.1175, 0],
    radius: 0.145,
  }]
  readonly title = 'Bowler Hat'

  createModel() {
    const geometry = new BowlerGeometry
    const felt = new MeshPhysicalNodeMaterial({
      envMap: studioEnvironment,
      envMapIntensity: 0.4,
      roughness: 0.94,
      sheen: 0.65,
      sheenColor: hsl.integer(332, 5, 43),
      sheenRoughness: 0.85,
    })
    const nap = mx_noise_float(positionLocal.mul(480)).mul(0.5).add(0.5)
    felt.colorNode = mix(color(hsl.integer(315, 6, 16)), color(hsl.integer(318, 5, 29)), nap)
    const ribbon = new MeshPhysicalNodeMaterial({
      color: hsl.integer(301, 7, 10),
      envMap: studioEnvironment,
      envMapIntensity: 0.5,
      roughness: 0.32,
      sheen: 0.8,
      sheenColor: hsl.integer(315, 6, 37),
      sheenRoughness: 0.48,
    })
    return new PickupModel([
      {
        name: 'bowler-felt',
        geometry: geometry.felt,
        material: felt,
      },
      {
        name: 'bowler-ribbon',
        geometry: geometry.ribbon,
        material: ribbon,
      },
    ])
  }
}
