/** when the page last reloaded for a chunk that failed to load, in the tab’s session storage */
const reloadKey = 'slop-gallery-stale-chunk-reload'
/** what the page that reloaded leaves the next one to report, in the tab’s session storage, see {@link takeStaleChunkReload} */
const reportKey = 'slop-gallery-stale-chunk-report'
/** milliseconds after such a reload within which another failure no longer reloads, so a chunk that is missing for good cannot loop */
const cooldown = 30_000

/** a reload for a stale chunk, as the page that reloaded saw it */
export type StaleChunkReload = {
  /** when it reloaded, in Unix milliseconds */
  at: number
  /** the path of the chunk that failed to load, if known */
  chunk?: string
  /** the telemetry session the reload ended, if any */
  sessionId?: string
}

/** The session a reload ends, set by the telemetry, which this module must not import: it loads the world, whose chunks may be the stale ones. */
export const staleChunkReloads: {sessionId?: string} = {}

const readLastReload = () => {
  try {
    return Number(sessionStorage.getItem(reloadKey))
  } catch {
    return 0
  }
}
/** The path of the chunk in a failed dynamic import’s message, like “Failed to fetch dynamically imported module: https://…/assets/Forge-abc.js”, which names one of the build’s own files and nothing else. */
const chunkPath = (error: unknown) => {
  const url = Error.isError(error) ? /\bhttps?:\/\/\S+/u.exec(error.message)?.[0] : undefined
  return url ? URL.parse(url)?.pathname : undefined
}

/** The reload for a stale chunk that led to this page, once: it is gone after the first call. */
export function takeStaleChunkReload(): StaleChunkReload | undefined {
  try {
    const report = sessionStorage.getItem(reportKey)
    sessionStorage.removeItem(reportKey)
    return report ? JSON.parse(report) as StaleChunkReload : undefined
  } catch {}
}

/**
 * Whether the chunk at `path` arrives as itself when fetched anew past the browser’s cache, which replaces whatever the browser kept of it, rather than as the page its server answers for a file it doesn’t know.
 * The browser keeps such a page as long as it would have kept the chunk, which is for good, so a chunk a deploy didn’t serve yet while it spread would otherwise fail on every reload.
 */
export async function refetchChunk(path: string) {
  try {
    const response = await fetch(path, {
      cache: 'reload',
      signal: AbortSignal.timeout(10_000),
    })
    await response.arrayBuffer()
    return response.ok && !response.headers.get('content-type')?.startsWith('text/html')
  } catch {
    return false
  }
}

/** how long to wait before each fetch of a chunk that failed again after a reload, in ms, about two minutes in all, as long as a deploy may take to spread */
const refetchDelays = [1000, 2000, 4000, 8000, 15_000, 30_000, 60_000]
/** whether the page already fetches a chunk anew until it arrives, which reloads it then */
let refetching = false
const wait = (milliseconds: number) => new Promise(resolve => setTimeout(resolve, milliseconds))
/** Leaves the report of a reload for the chunk at `chunk` to the next page, see {@link takeStaleChunkReload}, and reloads. */
const reloadFor = (chunk?: string) => {
  const now = Date.now()
  const report: StaleChunkReload = {
    at: now,
    ...chunk ? {chunk} : {},
    ...staleChunkReloads.sessionId ? {sessionId: staleChunkReloads.sessionId} : {},
  }
  try {
    sessionStorage.setItem(reloadKey, String(now))
    sessionStorage.setItem(reportKey, JSON.stringify(report))
  } catch {}
  location.reload()
}
/** Fetches the chunk at `chunk` anew until it arrives, after each of {@link refetchDelays}, and reloads once it did; after the last, a later failure may try again. */
const refetchUntilServed = async (chunk: string) => {
  refetching = true
  try {
    for (const delay of refetchDelays) {
      await wait(delay)
      if (await refetchChunk(chunk)) {
        reloadFor(chunk)
        return
      }
    }
  } finally {
    refetching = false
  }
}
/** Fetches what the browser kept of the chunk at `chunk` anew, if known, and reloads, whatever arrived. */
const refetchAndReload = async (chunk?: string) => {
  if (chunk) {
    await refetchChunk(chunk)
  }
  reloadFor(chunk)
}
// Every file of a build is named by its content hash, and a deploy only serves its own. A page still running the previous build finds the chunks it loads on demand gone, like a room or a Knot material, so it reloads into the current build. What the browser kept of the chunk is fetched anew first, in case the chunk is the current build’s and was only answered wrongly while the deploy spread.
if (import.meta.env.PROD) {
  globalThis.addEventListener('vite:preloadError', event => {
    // Vite hands the failed import’s error over as the event’s payload.
    const chunk = chunkPath((event as Event & {payload?: unknown}).payload)
    if (Date.now() - readLastReload() < cooldown) {
      // The reload brought the current build, which still can’t load the chunk, so it is answered wrongly, like by a deploy that is still spreading. It is fetched anew until it arrives, then the page reloads.
      if (chunk && !refetching) {
        refetchUntilServed(chunk).catch(() => {})
      }
      return
    }
    event.preventDefault()
    refetchAndReload(chunk).catch(() => location.reload())
  })
}
