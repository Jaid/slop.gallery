import {expect, test} from 'bun:test'

import {renderToStaticMarkup} from 'react-dom/server'

import AiConnection from '#component/AiConnection'
import Menu from '#component/Menu'

import {createAiBackend} from '../../src/lib/ai/backends/index.ts'
import {inCaptionLanguage} from '../../src/lib/ai/captionLanguage.ts'
import {defaultAiHost, patchAiSettings, readAiSettings} from '../../src/lib/ai/settings.ts'
import {useIntro} from '../../src/lib/gallery/intro.ts'
import readQueryOverrides from '../../src/lib/queryOverrides.ts'

test('?eager_audio prepares narration ahead', () => {
  expect(readAiSettings('').eager_audio).toBe(false)
  expect(readAiSettings('?eager_audio=true').eager_audio).toBe(true)
})
test('?language adds one paragraph to the caption prompt for a supported language only', () => {
  for (const [code, name] of [['en', 'English'], ['de', 'German'], ['es', 'Spanish'], ['it', 'Italian'], ['fr', 'French'], ['fi', 'Finnish']]) {
    const {language} = readAiSettings(`?language=${code}`)
    expect(inCaptionLanguage('Original', language)).toBe(`Original\n\nWrite in the user’s preferred language: ${name}`)
  }
  for (const query of ['', '?language', '?language=', '?language=nl', '?language=constructor', '?language=de%0Aextra']) {
    expect(readAiSettings(query).language).toBeUndefined()
  }
})
test('?request_minimum_time takes a number of seconds that is not negative, and 0 for anything else', () => {
  expect(readAiSettings('').request_minimum_time).toBe(0)
  expect(readAiSettings('?request_minimum_time=3').request_minimum_time).toBe(3)
  expect(readAiSettings('?request_minimum_time=0.5').request_minimum_time).toBe(0.5)
  for (const value of ['', 'true', '-1', 'Infinity', 'soon']) {
    expect(readAiSettings(`?request_minimum_time=${value}`).request_minimum_time).toBe(0)
  }
  expect(readQueryOverrides('http://localhost/?request_minimum_time=4')).toEqual({request_minimum_time: 4})
})
test('?ai_host names the base URL of the Slop Gallery service the AI comes from, a bare host meaning HTTPS, and the NAS’s for a flag or anything else', () => {
  expect(defaultAiHost).toBe('https://slop.nas.lan/')
  expect(readAiSettings('').ai_host).toBe(defaultAiHost)
  expect(readAiSettings('?ai_host=example.com').ai_host).toBe('https://example.com/')
  expect(readAiSettings('?ai_host=%20localhost:3311%20').ai_host).toBe('https://localhost:3311/')
  expect(readAiSettings(`?ai_host=${encodeURIComponent('http://10.0.0.22:3311')}`).ai_host).toBe('http://10.0.0.22:3311/')
  // A path stays, so endpoints resolve beneath it, but no query or fragment.
  expect(readAiSettings(`?ai_host=${encodeURIComponent('https://example.com/slop?token=1#top')}`).ai_host).toBe('https://example.com/slop/')
  expect(readAiSettings(`?ai_host=${encodeURIComponent('https://example.com/slop/')}`).ai_host).toBe('https://example.com/slop/')
  for (const value of ['', '%20', 'true', 'false', '0', 'ftp://example.com', 'exa%20mple.com']) {
    expect(readAiSettings(`?ai_host=${value}`).ai_host).toBe(defaultAiHost)
  }
  expect(readQueryOverrides('http://localhost/?ai_host=example.com')).toEqual({ai_host: 'https://example.com/'})
  // The default service is no override.
  expect(readQueryOverrides('http://localhost/?ai_host=slop.nas.lan')).toBeUndefined()
})
test('the AI comes from the Slop Gallery service at ?ai_host', () => {
  expect(createAiBackend(readAiSettings('?ai_host=example.com/slop'))).toMatchObject({
    base: 'https://example.com/slop/',
    title: 'AI service',
  })
  expect(createAiBackend(readAiSettings(''))).toMatchObject({base: defaultAiHost})
})
test('?ai=false disables AI, while a missing parameter keeps it on', () => {
  expect(readAiSettings('?ai=false').ai).toBe(false)
  expect(readAiSettings('').ai).toBe(true)
})
test('settings changes cannot switch AI back on when the page disabled it', () => {
  const params = readAiSettings('?ai=false')
  expect(patchAiSettings(params, {ai: true}, false).ai).toBe(false)
  expect(patchAiSettings(params, {eager_audio: true}, false)).toMatchObject({
    ai: false,
    eager_audio: true,
  })
  const enabled = readAiSettings('')
  expect(patchAiSettings(enabled, {ai: false}, true).ai).toBe(false)
  const disabled = {
    ...enabled,
    ai: false,
  }
  expect(patchAiSettings(disabled, {ai: true}, true).ai).toBe(true)
  expect(patchAiSettings(enabled, {eager_audio: true}, true).ai).toBe(true)
})
test('a settings change that changes nothing keeps the settings, so nothing depending on them starts over', () => {
  const params = readAiSettings('?eager_audio=true')
  expect(patchAiSettings(params, {
    ai: true,
    eager_audio: true,
  }, true)).toBe(params)
  const disabled = readAiSettings('?ai=false')
  expect(patchAiSettings(disabled, {ai: true}, false)).toBe(disabled)
  expect(patchAiSettings(params, {eager_audio: false}, true)).not.toBe(params)
})
/** what `useGalleryAI` gives the menu for the page `query` */
const settingsFor = (query: string) => {
  const params = readAiSettings(query)
  return {
    available: params.ai,
    backend: createAiBackend(params),
    params,
    setParams: () => {},
  }
}
// The menu after the intro, which leaves out the AI options either way. Server rendering reads the store’s initial state.
const renderMenu = (available: boolean) => {
  const {orbit} = useIntro.getInitialState()
  Object.assign(useIntro.getInitialState(), {orbit: null})
  try {
    return renderToStaticMarkup(<Menu {...settingsFor(available ? '' : '?ai=false')} />)
  } finally {
    Object.assign(useIntro.getInitialState(), {orbit})
  }
}
test('the menu hides every AI option for ?ai=false', () => {
  const hidden = renderMenu(false)
  expect(hidden).not.toContain('data-testid="connection"')
  expect(hidden).not.toContain('ai-connection-title')
  expect(hidden).toContain('Mute audio')
  expect(hidden).toContain('Heavy graphics')
  const shown = renderMenu(true)
  expect(shown).toContain('data-testid="connection"')
})
test('the AI section shows nothing but the service’s title and the switch for AI, asking for no key at all', () => {
  const html = renderToStaticMarkup(<AiConnection {...settingsFor('')} />)
  expect(html).toContain('AI service')
  expect(html).toMatch(/<header\b[^>]*>.*?<label\b[^>]*>Enabled<input type="checkbox" checked=""\/><\/label><\/header>/u)
  expect(html).not.toContain('type="password"')
  expect(html).not.toContain('<p')
  expect(renderToStaticMarkup(<AiConnection {...settingsFor('?ai=false')} />)).toMatch(/Enabled<input type="checkbox"\/>/u)
})
