import Portfolio from '../base/Portfolio.ts'
import bread from './artworks/bread/meta.ts'
import cat from './artworks/cat/meta.ts'
import chicken from './artworks/chicken/meta.ts'
import dog from './artworks/dog/meta.ts'
import duck from './artworks/duck/meta.ts'
import frog from './artworks/frog/meta.ts'
import fruit from './artworks/fruit/meta.ts'
import ghosts from './artworks/ghosts/meta.ts'
import gleaners from './artworks/gleaners/meta.ts'
import gnomes from './artworks/gnomes/meta.ts'
import goose from './artworks/goose/meta.ts'
import jatte from './artworks/jatte/meta.ts'
import lobster from './artworks/lobster/meta.ts'
import orange from './artworks/orange/meta.ts'
import pigeon from './artworks/pigeon/meta.ts'
import toast from './artworks/toast/meta.ts'
import tree from './artworks/tree/meta.ts'
import venus from './artworks/venus/meta.ts'
import wave from './artworks/wave/meta.ts'
import wolf from './artworks/wolf/meta.ts'

/** The works the gallery opened with. Their order decides which of them takes which slot, so append new ones rather than reordering these. */
export default new Portfolio({
  goose,
  orange,
  dog,
  wolf,
  tree,
  pigeon,
  toast,
  cat,
  fruit,
  ghosts,
  duck,
  bread,
  frog,
  lobster,
  wave,
  venus,
  gleaners,
  gnomes,
  jatte,
  chicken,
})
