import {CanvasTexture, MeshStandardNodeMaterial, SRGBColorSpace} from 'three/webgpu'

import {lightIndoors} from '../../materials/lights/index.ts'

/** Fired lettering on the east wall’s enamel station nameplate. Left is north when facing it. */
export default class MeridianSign extends MeshStandardNodeMaterial {
  private readonly signTexture: CanvasTexture<OffscreenCanvas>

  constructor() {
    const width = 1536
    const height = 792
    const canvas = new OffscreenCanvas(width, height)
    const painter = canvas.getContext('2d')!
    const gradient = painter.createLinearGradient(0, 0, 0, height)
    gradient.addColorStop(0, '#325858')
    gradient.addColorStop(1, '#132f33')
    painter.fillStyle = gradient
    painter.fillRect(0, 0, width, height)
    painter.strokeStyle = '#bf9a61'
    painter.lineWidth = 6
    painter.strokeRect(32, 32, width - 64, height - 64)
    painter.lineWidth = 2
    painter.strokeRect(47, 47, width - 94, height - 94)
    const title = (text: string, y: number, font: string, tracking: string, tint: string) => {
      painter.fillStyle = tint
      painter.font = font
      painter.textAlign = 'center'
      painter.letterSpacing = tracking
      painter.fillText(text, width / 2, y)
    }
    title('WEST PASSAGE', 181, '600 41px sans-serif', '11px', '#d2b37c')
    title('Meridian', 348, '146px serif', '5px', '#fff0d0')
    title('LODGE     ·     SIENNA', 519, '600 55px sans-serif', '7px', '#ffedca')
    title('NORTH                           SOUTH', 614, '600 34px sans-serif', '8px', '#dfc594')
    painter.strokeStyle = '#e6c58e'
    painter.lineWidth = 5
    painter.beginPath()
    painter.moveTo(251, 405)
    painter.lineTo(1285, 405)
    for (const side of [-1, 1]) {
      const x = width / 2 + side * 501
      painter.moveTo(x - side * 26, 480)
      painter.lineTo(x, 500)
      painter.lineTo(x - side * 26, 520)
      painter.moveTo(x, 500)
      painter.lineTo(x - side * 93, 500)
    }
    painter.stroke()
    const texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    texture.anisotropy = 8
    super({
      map: texture,
      roughness: 0.61,
      envMapIntensity: 0.2,
    })
    lightIndoors(this)
    this.signTexture = texture
  }

  override dispose() {
    this.signTexture.dispose()
    super.dispose()
  }
}
