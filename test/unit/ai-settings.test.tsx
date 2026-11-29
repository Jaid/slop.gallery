import {expect, test} from 'bun:test'

import {renderToStaticMarkup} from 'react-dom/server'

import AiConnection from '#component/AiConnection'
import Menu from '#component/Menu'

import {createAiBackend} from '../../src/lib/ai/backends/index.ts'
import {patchAiSettings, readAiSettings, tieredModel} from '../../src/lib/ai/settings.ts'
import {useIntro} from '../../src/lib/gallery/intro.ts'
import readQueryOverrides from '../../src/lib/queryOverrides.ts'

test('Neon is the default model for generated flavor text', () => {
  expect(readAiSettings('').text_model).toBe('google/gemini-4-neon')
})
test('model and narration preferences remain configurable through URL parameters', () => {
  const customSettingsQuery = new URLSearchParams({
    text_model: 'custom-text',
    image_model: 'custom-image',
    audio_model: 'custom-audio',
    text_model_effort: 'high',
    narrator_voice: 'custom-voice',
    narrator_character: 'custom-character',
    eager_audio: 'true',
  })
  const searchParams = customSettingsQuery.toString()
  const params = readAiSettings(`?${searchParams}`)
  expect(params).toMatchObject({
    text_model: 'custom-text',
    image_model: 'custom-image',
    audio_model: 'custom-audio',
    text_model_effort: 'high',
    narrator_voice: 'custom-voice',
    narrator_character: 'custom-character',
    eager_audio: true,
  })
})
test('?stt_model picks the model that times generated narration, and false skips that step', () => {
  const fallback = readAiSettings('').stt_model
  expect(fallback).toMatch(/^[\w-]+\/[\w\-.]+$/u)
  expect(readAiSettings('?stt_model=elevenlabs/scribe-v2').stt_model).toBe('elevenlabs/scribe-v2')
  expect(readAiSettings('?stt_model=false').stt_model).toBe(false)
  expect(readAiSettings('?stt_model=0').stt_model).toBe(false)
  expect(readAiSettings('?stt_model').stt_model).toBe(fallback)
  expect(readAiSettings('?stt_model=true').stt_model).toBe(fallback)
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
test('the narrator voice is only set by a non-blank ?narrator_voice, so the seed picks it otherwise', () => {
  expect(readAiSettings('').narrator_voice).toBeUndefined()
  expect(readAiSettings('?narrator_voice=').narrator_voice).toBeUndefined()
  expect(readAiSettings('?narrator_voice=Puck').narrator_voice).toBe('Puck')
})
test('the narrator character is only set by a non-blank ?narrator_character, so the seed picks it otherwise', () => {
  expect(readAiSettings('').narrator_character).toBeUndefined()
  expect(readAiSettings('?narrator_character=').narrator_character).toBeUndefined()
  expect(readAiSettings('?narrator_character=%20').narrator_character).toBeUndefined()
  expect(readAiSettings('?narrator_character=calm').narrator_character).toBe('calm')
})
test('?ai_tier appends OpenRouter’s routing variant, and nothing without a valid tier', () => {
  expect(readAiSettings('').ai_tier).toBeUndefined()
  expect(readAiSettings('?ai_tier=flex').ai_tier).toBe('flex')
  expect(readAiSettings('?ai_tier=priority').ai_tier).toBe('priority')
  for (const value of ['', 'fast', 'floor', 'FLEX', 'default']) {
    expect(readAiSettings(`?ai_tier=${value}`).ai_tier).toBeUndefined()
  }
  expect(tieredModel('google/gemini-4-argon', undefined)).toBe('google/gemini-4-argon')
  expect(tieredModel('google/gemini-4-argon', 'flex')).toBe('google/gemini-4-argon:floor')
  expect(tieredModel('google/gemini-3.8-flash-tts', 'priority')).toBe('google/gemini-3.8-flash-tts:nitro')
})
test('?openrouter_host names the origin serving OpenRouter’s API, a bare host meaning HTTPS', () => {
  expect(readAiSettings('').openrouter_host).toBe('https://openrouter.ai')
  expect(readAiSettings('?openrouter_host=openrouter.nas.lan').openrouter_host).toBe('https://openrouter.nas.lan')
  expect(readAiSettings('?openrouter_host=%20openrouter.nas.lan/%20').openrouter_host).toBe('https://openrouter.nas.lan')
  expect(readAiSettings('?openrouter_host=localhost:3310').openrouter_host).toBe('https://localhost:3310')
  expect(readAiSettings(`?openrouter_host=${encodeURIComponent('http://10.0.0.22:3310/api/v1')}`).openrouter_host).toBe('http://10.0.0.22:3310')
  for (const value of ['', '%20', 'ftp://example.com', 'exa%20mple.com']) {
    expect(readAiSettings(`?openrouter_host=${value}`).openrouter_host).toBe('https://openrouter.ai')
  }
})
test('?openrouter_key gives a key, and a flag or anything else none', () => {
  expect(readAiSettings('').openrouter_key).toBeUndefined()
  expect(readAiSettings('?openrouter_key=sk-or-v1-test').openrouter_key).toBe('sk-or-v1-test')
  for (const value of ['', '%20', 'true', '1', 'false', '0']) {
    expect(readAiSettings(`?openrouter_key=${value}`).openrouter_key).toBeUndefined()
  }
})
test('a key from ?openrouter_key never shows in the query overrides that telemetry records', () => {
  expect(readQueryOverrides('http://localhost/?openrouter_key=sk-or-v1-test')).toEqual({openrouter_key: 'redacted'})
  expect(readQueryOverrides('http://localhost/?openrouter_host=openrouter.nas.lan')).toEqual({openrouter_host: 'https://openrouter.nas.lan'})
})
test('?service_endpoint names the base URL of a Slop Gallery service, a bare host meaning HTTPS, and nothing for a flag or anything else', () => {
  expect(readAiSettings('').service_endpoint).toBeUndefined()
  expect(readAiSettings('?service_endpoint=slop.nas.lan').service_endpoint).toBe('https://slop.nas.lan/')
  expect(readAiSettings('?service_endpoint=%20localhost:3311%20').service_endpoint).toBe('https://localhost:3311/')
  expect(readAiSettings(`?service_endpoint=${encodeURIComponent('http://10.0.0.22:3311')}`).service_endpoint).toBe('http://10.0.0.22:3311/')
  // A path stays, so endpoints resolve beneath it, but no query or fragment.
  expect(readAiSettings(`?service_endpoint=${encodeURIComponent('https://example.com/slop?token=1#top')}`).service_endpoint).toBe('https://example.com/slop/')
  expect(readAiSettings(`?service_endpoint=${encodeURIComponent('https://example.com/slop/')}`).service_endpoint).toBe('https://example.com/slop/')
  for (const value of ['', '%20', 'true', 'false', '0', 'ftp://example.com', 'exa%20mple.com']) {
    expect(readAiSettings(`?service_endpoint=${value}`).service_endpoint).toBeUndefined()
  }
  expect(readQueryOverrides('http://localhost/?service_endpoint=slop.nas.lan')).toEqual({service_endpoint: 'https://slop.nas.lan/'})
})
test('a Slop Gallery service takes over from OpenRouter, wherever that is', () => {
  expect(createAiBackend(readAiSettings('?service_endpoint=slop.nas.lan&openrouter_host=openrouter.nas.lan'), 'sk-or-v1-test')).toMatchObject({
    id: 'service',
    host: 'slop.nas.lan',
    connected: true,
  })
  expect(createAiBackend(readAiSettings('?openrouter_host=openrouter.nas.lan'), '')).toMatchObject({
    id: 'openrouter',
    host: 'openrouter.nas.lan',
    connected: true,
    keyed: false,
  })
  expect(createAiBackend(readAiSettings(''), '')).toMatchObject({
    id: 'openrouter',
    host: 'OpenRouter',
    connected: false,
    keyed: true,
  })
})
test('?ai=false disables AI, while a missing parameter keeps it on', () => {
  expect(readAiSettings('?ai=false').ai).toBe(false)
  expect(readAiSettings('').ai).toBe(true)
})
test('settings changes cannot switch AI back on when the page disabled it', () => {
  const params = readAiSettings('?ai=false')
  expect(patchAiSettings(params, {ai: true}, false).ai).toBe(false)
  expect(patchAiSettings(params, {narrator_voice: 'other'}, false)).toMatchObject({
    ai: false,
    narrator_voice: 'other',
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
/** what `useGalleryAI` gives the menu for the page `query` and the player’s `key` */
const settingsFor = (query: string, key = '') => {
  const params = readAiSettings(query)
  return {
    available: params.ai,
    backend: createAiBackend(params, key),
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
  expect(hidden).not.toContain('OpenRouter')
  expect(hidden).not.toContain('API key')
  expect(hidden).not.toContain('ai-connection-title')
  expect(hidden).not.toContain('type="password"')
  expect(hidden).toContain('Mute audio')
  expect(hidden).toContain('Heavy graphics')
  const shown = renderMenu(true)
  expect(shown).toContain('data-testid="connection"')
  expect(shown).toContain('API key')
})
// the switch for AI in the section’s header, on
const switchedOn = /<header\b[^>]*>.*?<label\b[^>]*>Enabled<input type="checkbox" checked=""\/><\/label><\/header>/u
test('another host than OpenRouter locks the key input and connects alone', () => {
  const html = renderToStaticMarkup(<AiConnection {...settingsFor('?openrouter_host=openrouter.nas.lan')} />)
  expect(html).toMatch(/<input[^>]*\bid="settings-key"[^>]*\bdisabled=""/u)
  expect(html).toContain('placeholder="Added by openrouter.nas.lan"')
  expect(html).toMatch(switchedOn)
  expect(html).not.toContain('Disconnect')
  const plain = renderToStaticMarkup(<AiConnection {...settingsFor('')} />)
  expect(plain).not.toMatch(/<input[^>]*\bdisabled=""/u)
  expect(plain).toContain('Not connected')
  expect(plain).not.toContain('type="checkbox"')
  expect(plain).toContain('only goes to OpenRouter')
  const keyed = renderToStaticMarkup(<AiConnection {...settingsFor('', 'sk-or-v1-test')} />)
  expect(keyed).toMatch(switchedOn)
  expect(keyed).toContain('Disconnect')
})
test('a Slop Gallery service connects alone and asks for no key at all', () => {
  const html = renderToStaticMarkup(<AiConnection {...settingsFor('?service_endpoint=slop.nas.lan&openrouter_host=openrouter.nas.lan', 'sk-or-v1-test')} />)
  expect(html).toContain('AI service')
  expect(html).not.toContain('openrouter.nas.lan')
  expect(html).not.toContain('OpenRouter')
  expect(html).not.toContain('API key')
  expect(html).not.toContain('type="password"')
  expect(html).not.toContain('Disconnect')
  // nothing but its title and the switch for AI
  expect(html).toMatch(switchedOn)
  expect(html).not.toContain('<p')
})
