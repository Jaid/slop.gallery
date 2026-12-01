import {color, float, max, mix, mx_noise_float, positionWorld, uv, vec2} from 'three/tsl'
import {MeshBasicNodeMaterial, MeshStandardNodeMaterial} from 'three/webgpu'

import {corridorHall} from '#src/lib/gallery/corridorHall.ts'

import MadeOnDemand from '../base/MadeOnDemand.ts'
import {heightNormal, line, visibleDetail} from '../filters.ts'
import {lightIndoors} from '../lights/index.ts'
import CorridorFloorMaterial from './CorridorFloorMaterial.ts'
import {surveyInlay} from './hallFinish.ts'

/** Finishes of the Meridian hall, built only with its geometry. Its walls share a separate material owned by Architecture. */
export default class CorridorHallMaterials extends MadeOnDemand {
  get bronze() {
    return this.once('bronze', () => lightIndoors(new MeshStandardNodeMaterial({
      color: '#c29c64',
      metalness: 0.69,
      roughness: 0.4,
      envMapIntensity: 0.66,
    })))
  }

  get dial() {
    return this.once('dial', () => {
      const material = lightIndoors(new MeshStandardNodeMaterial({
        roughness: 0.38,
        envMapIntensity: 0.68,
      }))
      const p = uv().sub(0.5).mul(2.13).toVar('surveyDial')
      const relief = surveyInlay(p)
      const latitudes = line(p.mul(vec2(1, 2.6)).length().sub(0.8), 0.006).max(line(p.mul(vec2(2.6, 1)).length().sub(0.8), 0.006))
      const mineral = mx_noise_float(p.mul(42)).mul(0.2).add(0.9)
      material.colorNode = mix(mix(color('#103737'), color('#38756e'), p.y.mul(0.5).add(0.5)).mul(mineral), color('#d6b985').mul(mineral), relief.max(latitudes.mul(0.5)))
      material.metalnessNode = relief.mul(0.74)
      material.roughnessNode = float(0.41).sub(relief.mul(0.12))
      material.normalNode = heightNormal(relief.mul(visibleDetail(max(p.x.fwidth(), p.y.fwidth()), 0.045)).mul(0.0015))
      return material
    })
  }

  get display() {
    return this.once('display', () => lightIndoors(new MeshStandardNodeMaterial({
      color: '#2d4d4e',
      roughness: 0.67,
      metalness: 0.13,
      envMapIntensity: 0.5,
    })))
  }

  get enamel() {
    return this.once('enamel', () => {
      const material = lightIndoors(new MeshStandardNodeMaterial({
        roughness: 0.32,
        metalness: 0.29,
        envMapIntensity: 0.53,
      }))
      const wash = mx_noise_float(positionWorld.mul(22)).mul(0.13).add(0.91)
      material.colorNode = color('#254543').mul(wash)
      return material
    })
  }

  get floor() {
    return this.once('floor', () => new CorridorFloorMaterial)
  }

  get housing() {
    return this.once('housing', () => lightIndoors(new MeshStandardNodeMaterial({
      color: '#264143',
      roughness: 0.73,
      metalness: 0.19,
      envMapIntensity: 0.44,
    })))
  }

  get indicators() {
    return this.once('indicators', () => {
      const material = new MeshBasicNodeMaterial
      material.colorNode = color('#ffce8b').mul(1.35)
      return material
    })
  }

  get opal() {
    return this.once('opal', () => {
      const material = new MeshBasicNodeMaterial
      const across = positionWorld.x.sub(corridorHall.x)
      const ribs = across.mul(142).sin().mul(visibleDetail(across.fwidth(), 0.044)).mul(0.13).add(1)
      const scallop = across.mul(17).cos().mul(0.07).add(1)
      material.colorNode = mix(color('#ffd196'), color('#fff4d7'), across.abs().smoothstep(0.25, 1.15).oneMinus()).mul(ribs.mul(scallop).mul(1.55))
      return material
    })
  }

  get vault() {
    return this.once('vault', () => {
      const material = lightIndoors(new MeshStandardNodeMaterial({
        roughness: 0.71,
        envMapIntensity: 0.34,
      }))
      const p = positionWorld.xz
      const across = p.x.sub(corridorHall.x).abs()
      const ribbing = across.mul(40).sin().mul(visibleDetail(across.fwidth(), 0.15))
      const plaster = mx_noise_float(p.mul(vec2(11, 5))).mul(0.045).add(0.96)
      const shoulder = across.smoothstep(0.55, 1.89)
      const coursing = line(across.sub(0.9), 0.008).max(line(across.sub(1.61), 0.012))
      material.colorNode = mix(color('#d4c7b1'), color('#aeb8a9'), shoulder).mul(plaster).mul(float(1).sub(coursing.mul(0.36)))
      material.normalNode = heightNormal(ribbing.mul(0.00055))
      return material
    })
  }
}
