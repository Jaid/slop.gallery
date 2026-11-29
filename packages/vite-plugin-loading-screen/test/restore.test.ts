import {expect, mock, test} from 'bun:test'

import {recoveryKey, restore} from '../src/lib/deferScripts.ts'

const origin = 'https://game.test'
/** just enough of a script element for the loader: its attributes, with `src` resolved like the browser’s */
class FakeScript extends EventTarget {
  async = false
  readonly attributes = new Map<string, string>
  defer = false
  noModule = false
  nonce = ''
  textContent = ''
  get src() {
    const src = this.attributes.get('src')
    if (!src) {
      return ''
    }
    const url = new URL(src, origin)
    return url.href
  }
  get type() {
    return this.attributes.get('type') ?? ''
  }
  setAttribute(name: string, value: string) {
    this.attributes.set(name, value)
  }
}
/** Runs the loader on a page with one deferred module entry, whose server answers each URL as `answer` says, and a session storage holding `stored`. */
const runLoader = async (answer: (url: string, attempt: number) => string, stored = new Map<string, string>) => {
  const inserted: Array<FakeScript> = []
  const slot = {
    attributes: [
      {
        name: 'type',
        value: 'module',
      },
      {
        name: 'crossorigin',
        value: '',
      },
      {
        name: 'src',
        value: '/main.js',
      },
      {
        name: 'data-loading-screen-script',
        value: '',
      },
    ],
    nonce: '',
    content: {textContent: ''},
    replaceWith: (script: FakeScript) => inserted.push(script),
  }
  const attempts = new Map<string, number>
  const fetches: Array<{
    cache?: RequestCache
    url: string
  }> = []
  const fetchStub = mock(async (url: string, init: RequestInit = {}) => {
    const attempt = attempts.get(url) ?? 0
    attempts.set(url, attempt + 1)
    fetches.push({
      url,
      cache: init.cache,
    })
    return new Response('…', {headers: {'content-type': answer(url, attempt)}})
  })
  const {promise: reloaded, resolve: reload} = Promise.withResolvers<void>()
  const page = {
    document: {
      createElement: () => new FakeScript,
      querySelectorAll: () => [slot],
    },
    sessionStorage: {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
    },
    performance: {
      // what the page fetched so far: its entry and a chunk the entry imports, a font of another origin and the wallpaper
      getEntriesByType: () => [`${origin}/main.js`, `${origin}/vendor.js`, 'https://fonts.test/font.js', `${origin}/wallpaper.jxl`].map(name => ({name})),
    },
    location: {
      href: `${origin}/?paused`,
      origin,
      reload: mock(reload),
    },
    fetch: fetchStub,
  }
  // The loader is inline page script, which only runs as text, here with the stubs in place of the page’s globals.
  const load = new Function(...Object.keys(page), `return ${restore}`) as (...globals: Array<unknown>) => Promise<void>
  await load(...Object.values(page))
  return {
    fetches,
    inserted,
    page,
    reloaded,
    stored,
  }
}
test('a script that fails to load, which its server answered with a page, has the page’s scripts fetched anew past the cache until they arrive, then reloads', async () => {
  // While the deploy spreads, the entry is answered with the page standing in for an unknown file, and right after with itself.
  const {fetches, inserted, page, reloaded, stored} = await runLoader((url, attempt) => (url.endsWith('/main.js') && attempt === 0 ? 'text/html; charset=utf-8' : 'application/javascript'))
  expect(inserted).toHaveLength(1)
  expect(inserted[0].src).toBe(`${origin}/main.js`)
  expect(fetches).toEqual([])
  inserted[0].dispatchEvent(new Event('error'))
  await reloaded
  // Its own scripts only, all of them in the first round, then just the one still answered wrongly.
  expect(fetches).toEqual([
    {
      url: `${origin}/main.js`,
      cache: 'reload',
    },
    {
      url: `${origin}/vendor.js`,
      cache: 'reload',
    },
    {
      url: `${origin}/main.js`,
      cache: 'reload',
    },
  ])
  expect(page.location.reload).toHaveBeenCalledTimes(1)
  expect(Number(stored.get(recoveryKey))).toBeWithin(Date.now() - 5000, Date.now() + 1)
})
test('a page that reloaded to recover less than a minute ago waits before it tries again', async () => {
  const {fetches, inserted, page} = await runLoader(() => 'application/javascript', new Map([[recoveryKey, String(Date.now())]]))
  inserted[0].dispatchEvent(new Event('error'))
  await Bun.sleep(100)
  expect(fetches).toEqual([])
  expect(page.location.reload).not.toHaveBeenCalled()
})
