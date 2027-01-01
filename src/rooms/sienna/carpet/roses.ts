import type Cartoon from './Cartoon.ts'

/** The Isfahan carpet’s eight-lobed rose and its variations, also cut from veneer in the aviary. */
export default function roses(a: Cartoon, ink: string, honey: string, flax: string) {
  const petal = new Path2D('M0 -21 Q-50 -54 -29 -81Q-14 -96 0 -110Q14 -96 29 -81Q50 -54 0 -21')
  function rose(x: number, y: number, size: number, outer: string, inner: string, petals = 8) {
    a.place(x, y, () => {
      a.oval(0, 0, 72, 72, ink, [ink, 15], [honey, 6])
      for (let i = 0; i < petals; i++) {
        a.place(0, 0, () => {
          a.path(petal, outer, [ink, 6])
          a.path('M0 -34Q-26 -56 0 -85Q26 -56 0 -34', inner)
          a.oval(0, -55, 5, 9, honey)
        }, i * 360 / petals, 8 / petals, 1)
      }
      a.oval(0, 0, 36, 36, inner, [ink, 12], [flax, 5])
      a.oval(0, 0, 16, 16, honey, [ink, 6])
    }, 0, size / 100)
  }
  return {
    petal,
    rose,
  }
}
