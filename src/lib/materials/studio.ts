import StudioEnvironment from 'knot-materials/StudioEnvironment.ts'

/**
 * The softly lit studio the gallery’s metals, glazes and other glossy things reflect instead of the gallery’s own environment, a dim, olive-tinted gradient that would mirror gold as khaki and steel as drab green: its softboxes draw the long, crisp highlights of polished metal along posts and rails, readable even in the dim Oculus. It is not a reflection of nearby artwork or people, so no extra scene render is needed.
 *
 * It lives as long as the page. Materials borrow it and must never dispose it.
 */
export const studioEnvironment = new StudioEnvironment
