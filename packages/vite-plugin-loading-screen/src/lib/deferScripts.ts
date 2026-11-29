import type {HtmlTagDescriptor} from 'vite'

/** Receives the attributes of one output script. Returning false keeps it in the HTML. */
export type DeferScript = (attributes: Readonly<Record<string, string | undefined>>) => boolean

const marker = 'data-loading-screen-script'
/** the session storage key holding when the page last reloaded to recover from a script that failed to load, in Unix milliseconds */
export const recoveryKey = 'loading-screen-recovery'
// Templates retain each script’s position and attributes without fetching or executing it.
// Start the app after the splash is installed, not after it is dismissed: the app dismisses it.
// A script that fails to load leaves the app unstarted for good, like one a deploy that is still spreading doesn’t serve yet. Its server may answer with a page standing in for a file it doesn’t know, which the browser then keeps as long as it would have kept the file. So the page fetches its own scripts and styles anew past the browser’s cache, which replaces whatever it kept, until each of them arrives as itself, then reloads; after two minutes it reloads anyway, in case the page itself was outdated, and never sooner than a minute after its last such reload.
export const restore = String.raw`(async () => {
  let recovering
  const failed = new Set
  const recover = src => {
    failed.add(src)
    recovering ??= (async () => {
      const wait = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds))
      let last = 0
      try {
        last = Number(sessionStorage.getItem('${recoveryKey}')) || 0
      } catch {}
      await wait(Math.max(0, last + 60000 - Date.now()))
      let pending = [...new Set([...failed, ...performance.getEntriesByType('resource').map(entry => entry.name)])].filter(name => {
        const url = new URL(name, location.href)
        return url.origin === location.origin && /\.(css|js|mjs)$/i.test(url.pathname)
      })
      for (const delay of [0, 1000, 2000, 4000, 8000, 15000, 30000, 60000]) {
        await wait(delay)
        const answers = await Promise.all(pending.map(async name => {
          try {
            const response = await fetch(name, {cache: 'reload'})
            await response.arrayBuffer()
            return response.ok && !/^text\/html/i.test(response.headers.get('content-type') ?? '') ? undefined : name
          } catch {
            return name
          }
        }))
        pending = answers.filter(Boolean)
        if (!pending.length) break
      }
      try {
        sessionStorage.setItem('${recoveryKey}', String(Date.now()))
      } catch {}
      location.reload()
    })()
  }
  for (const slot of document.querySelectorAll('template[${marker}]')) {
    const script = document.createElement('script')
    script.async = false
    for (const {name, value} of slot.attributes) {
      if (name !== '${marker}') script.setAttribute(name, value)
    }
    if (slot.nonce) script.nonce = slot.nonce
    script.textContent = slot.content.textContent
    const blocking = script.src && !script.noModule && !script.async && !script.defer && (!script.type || /^(text|application)\/(java|ecma)script$/i.test(script.type))
    const loaded = blocking && new Promise(resolve => {
      script.addEventListener('load', resolve, {once: true})
      script.addEventListener('error', resolve, {once: true})
    })
    if (script.src) script.addEventListener('error', () => recover(script.src), {once: true})
    slot.replaceWith(script)
    if (loaded) await loaded
  }
})()`

export default function deferScripts(html: string, tags: Array<HtmlTagDescriptor>, deferScript?: DeferScript) {
  const rewriter = new HTMLRewriter
  let deferred = false
  let deferredCount = 0
  let templateDepth = 0
  rewriter.on('template', {
    element(template) {
      templateDepth++
      template.onEndTag(() => {
        templateDepth--
      })
    },
  })
  rewriter.on('script', {
    element(script) {
      deferred = !templateDepth && script.namespaceURI === 'http://www.w3.org/1999/xhtml' && (deferScript?.(Object.fromEntries(script.attributes)) ?? true)
      if (deferred) {
        deferredCount++
        script.tagName = 'template'
        script.setAttribute(marker, '')
      }
    },
    text(chunk) {
      // Script text is raw; template text must escape markup and ampersands to round-trip.
      if (deferred) {
        chunk.replace(chunk.text, {html: false})
      }
    },
  })
  const transformed = rewriter.transform(html)
  if (deferredCount) {
    tags.push({
      tag: 'script',
      children: restore,
      injectTo: 'body',
    })
  }
  return {
    html: transformed,
    tags,
  }
}
