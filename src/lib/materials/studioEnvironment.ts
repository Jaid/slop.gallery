import StudioEnvironment from 'knot-materials/StudioEnvironment.ts'

let shared: StudioEnvironment | undefined
/** The HDR softboxes borrowed by polished surfaces. Only build the texture on first use; the page owns it, not any one material. */
export const getStudioEnvironment = () => shared ??= new StudioEnvironment
