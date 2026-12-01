import Curio from '#component/Curio'
import {curios} from '#src/lib/gallery/curios/index.ts'
import slopGallery from '#src/worlds/gallery/index.ts'

/** the curios lying in rooms in reach, see `World.reach` */
const present = curios.filter(curio => slopGallery.reach.covers(curio.room))

export default function Props() {
  return <>
    {present.map(curio => <Curio key={curio.id} curio={curio} />)}
  </>
}
