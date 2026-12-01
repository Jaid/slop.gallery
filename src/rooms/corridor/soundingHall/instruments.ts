import type {ReactCanvasTextureRecipe} from 'canvas-textures/react'

import {soundings} from './layout.ts'

const size = 512
/** Enamel depth recorders, one opposite each plate. Atlas rows, lettering and pointer positions all follow the same series as the exhibits. */
export const instruments = {
  width: size,
  height: soundings.length * size,
  name: 'sounding-line-instruments',
  prepare: () => Promise.resolve(),
  draw(ctx) {
    for (const [i, {number, species, depth}] of soundings.entries()) {
      ctx.save()
      ctx.translate(size / 2, size * (i + 0.5))
      const paper = ctx.createRadialGradient(-35, -45, 50, 0, 0, size / 2)
      paper.addColorStop(0, '#ffefc9')
      paper.addColorStop(0.87, '#e1d3ab')
      paper.addColorStop(1, '#a08d67')
      ctx.fillStyle = paper
      ctx.fillRect(-256, -256, size, size)
      const arc = (r: number, from = 0, to = 2 * Math.PI) => {
        ctx.beginPath()
        ctx.arc(0, 0, r, from, to)
        ctx.stroke()
      }
      ctx.strokeStyle = '#957e54'
      ctx.lineWidth = 2
      arc(239)
      arc(232)
      ctx.strokeStyle = '#263f40'
      ctx.lineWidth = 3
      arc(183, 0.8 * Math.PI, 2.2 * Math.PI)
      const angle = (meters: number) => Math.PI * (0.8 + 1.4 * Math.log10(meters) / 4)
      ctx.textAlign = 'center'
      ctx.fillStyle = '#294649'
      ctx.font = '17px serif'
      // A logarithmic scale lets the shallows occupy more than a single division. Mark each decade with its reading.
      for (let decade = 0; decade <= 4; decade++) {
        for (let digit = 1; digit <= (decade === 4 ? 1 : 9); digit++) {
          const meters = digit * 10 ** decade
          const a = angle(meters)
          ctx.save()
          ctx.rotate(a)
          ctx.fillRect(184, -1.5, digit === 1 ? 17 : 9, digit === 1 ? 4 : 2)
          ctx.restore()
          if (digit === 1) {
            ctx.fillText(meters >= 1000 ? `${meters / 1000}k` : String(meters), Math.cos(a) * 215, Math.sin(a) * 215 + 5)
          }
        }
      }
      ctx.save()
      ctx.rotate(angle(depth))
      ctx.fillStyle = '#8a4435'
      ctx.beginPath()
      ctx.moveTo(-26, -8)
      ctx.lineTo(181, 0)
      ctx.lineTo(-26, 8)
      ctx.fill()
      ctx.restore()
      ctx.fillStyle = '#a58450'
      ctx.beginPath()
      ctx.arc(0, 0, 12, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#183d40'
      ctx.font = 'bold 17px serif'
      ctx.fillText('S O U N D I N G   L I N E', 0, 50)
      ctx.font = 'bold 45px serif'
      ctx.fillText(`${depth} m`, 0, 99)
      ctx.font = 'italic 24px serif'
      ctx.fillText(species, 0, 137)
      ctx.font = '17px serif'
      ctx.fillText(`Station ${number}`, 0, 173)
      ctx.restore()
    }
  },
} satisfies ReactCanvasTextureRecipe<void>
