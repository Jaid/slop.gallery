import type SlopGalleryTelemetry from './SlopGalleryTelemetry.ts'

import readPermalink from 'read-permalink'

/** Log the page’s permalink as `gallery.permalink.read`: the search query as given, without its leading `?`, as `input` and what read-permalink reads from it, packed `data` state included, as `output`, both as JSON in the message, since attributes are cut off after 1 kB. */
export default function recordPermalink(telemetry: SlopGalleryTelemetry, search = typeof location === 'undefined' ? '' : location.search) {
  const query = search.startsWith('?') ? search.slice(1) : search
  telemetry.event('permalink.read', {}, JSON.stringify({
    input: query,
    output: readPermalink(`?${query}`),
  }))
}
