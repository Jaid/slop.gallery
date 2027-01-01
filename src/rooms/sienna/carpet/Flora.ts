import Cartoon from './Cartoon.ts'

/** What the flowers are dyed with, as CSS colors. */
export type Dyes = Record<'blue' | 'coral' | 'flax' | 'honey' | 'ink' | 'jade' | 'lapis' | 'pearl' | 'pink' | 'plum' | 'red' | 'sage' | 'sky' | 'straw', string>

/** The flowers, leaves and vines of the Isfahan, in millimeters with y pointing down, in any dyes, so whatever else in the room grows the same garden draws it by the same hand. */
export default class Flora extends Cartoon {
  leaf = (x: number, y: number, angle: number, scale = 1, dye = this.dyes.sage) => {
    this.place(x, y, () => this.path(this.leaves, dye, [this.dyes.ink, 5]), angle, scale)
  }
  /** A palmette seen in profile, with a pair of opposed curling calyxes enclosing a pomegranate. */
  lotus = (x: number, y: number, angle: number, scale: number, petals = this.dyes.pink, center = this.dyes.blue) => {
    const {coral, flax, honey, ink, pearl, plum, sky} = this.dyes
    this.place(x, y, () => {
      this.path('M0 123C-153 118 -172 -35 -108 -43Q-112 -97 -54 -102Q-29 -128 0 -174Q29 -128 54 -102Q112 -97 108 -43C172 -35 153 118 0 123Z', center, [ink, 26], [honey, 15], [plum, 6])
      const half = () => {
        this.path('M0 99Q142 97 117 -26Q104 -6 92 -10Q99 -79 46 -92Q77 -37 54 4Q29 37 0 34Z', petals, [ink, 8], [flax, 4])
        this.path('M26 70Q93 61 108 8Q79 39 61 28Q76 -1 73 -33Q56 24 26 70', coral)
        if (!this.plain) {
          this.place(88, 52, () => this.path(this.petal, sky, [ink, 10]), 53, 0.6)
          this.oval(68, 61, 8, 8, pearl)
        }
      }
      half()
      this.place(0, 0, half, 0, -1, 1)
      this.path('M0 44C-103 6 -21 -55 0 -126C21 -55 103 6 0 44Z', petals, [ink, 12], [flax, 6])
      this.path('M0 30Q-45 0 0 -79Q45 0 0 30', plum)
      this.oval(0, -11, 12, 20, honey)
      this.rose(0, 81, 43, flax, coral, 6)
    }, angle, scale)
  }
  rose = (x: number, y: number, size: number, outer: string, inner: string, petals = 8) => {
    const {flax, honey, ink} = this.dyes
    this.place(x, y, () => {
      this.oval(0, 0, 72, 72, ink, [ink, 15], [honey, 6])
      for (let i = 0; i < petals; i++) {
        this.place(0, 0, () => {
          this.path(this.petal, outer, [ink, 6])
          this.path('M0 -34Q-26 -56 0 -85Q26 -56 0 -34', inner)
          this.oval(0, -55, 5, 9, honey)
        }, i * 360 / petals, 8 / petals, 1)
      }
      this.oval(0, 0, 36, 36, inner, [ink, 12], [flax, 5])
      this.oval(0, 0, 16, 16, honey, [ink, 6])
    }, 0, size / 100)
  }
  saz = (x: number, y: number, angle: number, scale = 1, flip = 1, dye = this.dyes.jade) => {
    const {flax, honey, ink} = this.dyes
    this.place(x, y, () => {
      this.path(this.lance, dye, [ink, 13], [honey, 5])
      this.path('M-3 -16Q12 -43 6 -78Q2 -145 68 -177Q13 -145 19 -89Q26 -43 -3 -16', flax)
      if (!this.plain) {
        this.path('M9 -108L-5 -131M10 -83L31 -110M6 -66L-7 -84', null, [honey, 6])
      }
    }, angle, scale * flip, scale)
  }

  /** The secondary sprigs turn aside from the scrolling stem, each ending in a little three-lipped bud. */
  sprig = (x: number, y: number, angle: number, scale = 1, flip = 1) => {
    const {flax, ink, pink, plum, sky, straw} = this.dyes
    this.place(x, y, () => {
      this.vine('M0 0 Q85 -76 28 -156', straw, 6)
      this.leaf(22, -24, -23, 0.81)
      this.leaf(43, -66, 58, 0.7, sky)
      this.path('M31 -143Q-23 -149 -22 -196Q-3 -192 9 -180Q-8 -201 8 -220Q29 -212 28 -185Q34 -201 48 -202Q57 -164 31 -143', pink, [ink, 6])
      this.oval(20, -179, 9, 15, plum)
      this.oval(31, -150, 12, 9, flax, [ink, 4])
    }, angle, scale * flip, scale)
  }

  tendril = (x: number, y: number, angle: number, scale: number, flip: number) => {
    const {flax, honey, ink, jade, lapis, pink, plum, sage, sky} = this.dyes
    this.place(x, y, () => {
      this.path(this.curl, null, [plum, 12], [honey, 6])
      this.leaf(63, -32, -31, 0.63, jade)
      this.leaf(98, -110, -18, 0.62, sage)
      this.leaf(237, -119, 90, 0.53, jade)
      this.rose(183, -163, 40, sky, plum, 6)
      this.rose(113, -146, 34, pink, plum, 6)
      this.path('M36 -10Q142 -12 183 -73', null, [honey, 6])
      this.leaf(134, -31, 116, 0.58, lapis)
      for (const [cx, cy] of [[169, -73], [199, -74], [188, -47]]) {
        this.oval(cx, cy, 13, 14, flax, [ink, 6])
      }
    }, angle, scale * flip, scale)
  }
  vine = (path: string, dye = this.dyes.honey, size = 8) => this.path(path, null, [this.dyes.plum, size + 8], [dye, size])
  // Smaller curling florets, in the gaps left by the main stems.
  private readonly curl = new Path2D('M0 0C141 -3 77 -242 214 -211C289 -194 256 -90 177 -119Q138 -146 181 -169')
  private readonly lance = new Path2D('M0 0Q-20 -21 -13 -50L-26 -45Q-28 -78 -10 -99L-25 -92Q-16 -143 13 -152L1 -152Q30 -187 89 -183Q46 -164 51 -125L41 -139Q53 -90 34 -76L34 -92Q32 -53 8 -35Q7 -14 0 0')
  private readonly leaves = new Path2D('M0 0Q-25 -65 -12 -80Q-7 -50 0 -41Q5 -90 36 -101Q17 -74 22 -41Q13 -12 0 0Z')
  private readonly petal = new Path2D('M0 -21 Q-50 -54 -29 -81Q-14 -96 0 -110Q14 -96 29 -81Q50 -54 0 -21')
  /** `plain` leaves out the small marks that enliven wool underfoot but look like stray sticks and eyes on a wall: the ticks across long leaves and the outer sepals of the palmettes with their pearls. */
  constructor(ctx: Cartoon['ctx'], readonly dyes: Dyes, private readonly plain = false) {
    super(ctx)
  }
}
