import StudioEnvironment from 'knot-materials/StudioEnvironment.ts'

let studio: StudioEnvironment | undefined

/** The shared softboxes for polished surfaces. Borrowed for the page lifetime; just importing a material catalog must not build the texture. */
export default function getStudioEnvironment() {
  return studio ??= new StudioEnvironment
}
