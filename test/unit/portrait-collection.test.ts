import type {Portrait} from '../../src/lib/gallery/types.ts'

import {afterEach, describe, expect, mock, spyOn, test} from 'bun:test'

import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'

import ContextMenu from '#component/ContextMenu'
import PortraitCollection from '#component/PortraitCollection'
import PortraitTooltip from '#component/PortraitTooltip'

import {ArtworkThumbnails, makeThumbnail, thumbnailSize} from '../../src/lib/artworkThumbnails.ts'
import {cameraPose} from '../../src/lib/gallery/actions.ts'
import {useCollectionArrivals} from '../../src/lib/gallery/collectionArrivals.ts'
import {copyPortrait, portraitFileName, portraitImage} from '../../src/lib/gallery/portraitExport.ts'
import portraitObjects from '../../src/lib/gallery/portraitObjects.ts'
import {usePortraitSpectation} from '../../src/lib/gallery/portraitSpectation.ts'
import {useGallery} from '../../src/lib/gallery/store.ts'
import inlineEncoder from './fixtures/inlineEncoder.ts'
import samplePortraits from './fixtures/portraits.ts'

inlineEncoder()
const initial = {...useGallery.getInitialState()}
const png = new Uint8Array([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0x0D])
const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x1A, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x4C])
// A bare JXL codestream, like a default work’s image.
const jxl = new Uint8Array([0xFF, 0x0A, 0xFA, 0x1F, 0x19, 0])
/** The collection’s markup with the given works in it. Server rendering reads the store’s initial state. */
const render = (portraits: Array<Portrait>) => {
  Object.assign(useGallery.getInitialState(), {portraits})
  return renderToStaticMarkup(createElement(PortraitCollection))
}
/** The opening tag of the button of the work with the id. */
const itemOf = (html: string, id: string) => {
  const pattern = new RegExp(String.raw`<button\b[^>]*data-portrait="${id}"[^>]*>`, 'u')
  return pattern.exec(html)?.[0]
}
const tooltip = (year?: number) => renderToStaticMarkup(createElement(PortraitTooltip, {
  id: 'tooltip',
  portrait: {
    ...samplePortraits[0],
    year,
  },
}))
/** Object URLs that count up instead of the runtime’s, with what was revoked. */
const stubUrls = () => {
  let count = 0
  const create = spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:thumbnail-${++count}`)
  const revoke = spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  return {
    create,
    revoke,
    restore: () => {
      create.mockRestore()
      revoke.mockRestore()
    },
  }
}
/** The browser’s image decoding and canvas, faked just far enough to watch what is decoded, drawn at which size and encoded how, until `restore` puts the real ones back. */
const stubCanvas = () => {
  const descriptors = {
    createImageBitmap: Object.getOwnPropertyDescriptor(globalThis, 'createImageBitmap'),
    OffscreenCanvas: Object.getOwnPropertyDescriptor(globalThis, 'OffscreenCanvas'),
  }
  const bitmap = {
    width: 3072,
    height: 1536,
    close: mock(() => {}),
  }
  const decode = mock(async (_image: Blob) => bitmap)
  const drawn: Array<{
    /** the arguments after the image: where it is drawn, and before that, the part of it drawn */
    area: Array<number>
    height: number
    image: unknown
    width: number
  }> = []
  const encoded: Array<ImageEncodeOptions> = []
  Object.defineProperty(globalThis, 'createImageBitmap', {
    configurable: true,
    writable: true,
    value: decode,
  })
  Object.defineProperty(globalThis, 'OffscreenCanvas', {
    configurable: true,
    writable: true,
    value: class {
      constructor(readonly width: number, readonly height: number) {}
      convertToBlob(options: ImageEncodeOptions) {
        encoded.push(options)
        return Promise.resolve(new Blob([options.type === 'image/png' ? png : webp], {type: options.type}))
      }
      getContext() {
        return {
          drawImage: (image: unknown, ...area: Array<number>) => drawn.push({
            image,
            area,
            width: this.width,
            height: this.height,
          }),
        }
      }
    },
  })
  return {
    bitmap,
    decode,
    drawn,
    encoded,
    restore: () => {
      for (const [key, descriptor] of Object.entries(descriptors)) {
        if (descriptor) {
          Object.defineProperty(globalThis, key, descriptor)
        } else {
          Reflect.deleteProperty(globalThis, key)
        }
      }
    },
  }
}
afterEach(() => {
  Object.assign(useGallery.getInitialState(), initial)
  Object.assign(usePortraitSpectation.getInitialState(), {id: null})
})
describe('portrait collection', () => {
  test('shows every work in the world as a square button that shows it up close, named after it once interacted with', () => {
    const portraits = initial.portraits.map((portrait, index) => ({
      ...portrait,
      interacted: index % 2 === 0,
    }))
    const html = render(portraits)
    expect(portraits.length).toBeGreaterThan(1)
    expect(html).toContain('data-testid="portrait-collection"')
    expect(html.match(/<li\b/gu)).toHaveLength(portraits.length)
    for (const portrait of portraits) {
      const work = itemOf(html, portrait.id)
      // The cell makes it a square, whatever the shape of its frame.
      expect(work).not.toContain('style=')
      expect(work).toContain(`aria-label="${portrait.interacted ? portrait.title : 'Untouched work'}"`)
      // None shows up close before the player clicks one.
      expect(work).toContain('aria-pressed="false"')
    }
    // No menu is open before the player asks for one.
    expect(html).not.toContain('role="menu"')
  })
  test('orders only the displayed copy by walking distance from the player to each live work, keeping ties in collection order', () => {
    const previous = cameraPose.position
    const portraits: Array<Portrait> = [
      {
        ...samplePortraits[0],
        position: [20, 2, -10],
      }, // upstairs: 6
      {
        ...samplePortraits[1],
        position: [16, 0, -10],
      }, // level: 4
      {
        ...samplePortraits[2],
        position: [20, 0, -6],
      }, // also 4
      {
        ...samplePortraits[3],
        hung: false,
        position: [0, 0, 0],
      }, // away from its stored pose, now 1
    ]
    const ids = portraits.map(portrait => portrait.id)
    const physical = {
      x: 21,
      y: 0,
      z: -10,
    }
    portraitObjects.set(ids[3], {body: {translation: () => physical}} as Parameters<typeof portraitObjects.set>[1])
    const order = () => render(portraits).matchAll(/data-portrait="([^"]+)"/gu).map(match => match[1]).toArray()
    try {
      cameraPose.position = [20, 0, -10]
      expect(order()).toEqual([ids[3], ids[1], ids[2], ids[0]])
      cameraPose.position = [20, 2, -10]
      expect(order()).toEqual([ids[0], ids[3], ids[1], ids[2]])
      expect(portraits.map(portrait => portrait.id)).toEqual(ids)
    } finally {
      cameraPose.position = previous
      portraitObjects.delete(ids[3])
    }
  })
  test('the works brought in under this pause menu lead it in the order they came, after a square for each file still dragged in or decoded, wherever they wait', () => {
    const previous = cameraPose.position
    const portraits: Array<Portrait> = samplePortraits.slice(0, 4).map((portrait, index) => ({
      ...portrait,
      hung: false,
      position: [index * 5, 0, 0],
    }))
    const ids = portraits.map(portrait => portrait.id)
    const arrivals = useCollectionArrivals.getInitialState()
    try {
      cameraPose.position = [0, 0, 0]
      // the farthest work brought in last, one still decoding before the nearer one of the import before, and one that left meanwhile
      Object.assign(arrivals, {
        dragged: 2,
        places: [{
          id: ids[3],
          key: 'latest',
        }, {
          key: 'decoding',
        }, {
          id: ids[2],
          key: 'earlier',
        }, {
          id: 'used-up',
          key: 'gone',
        }],
      })
      const html = render(portraits)
      expect(html.match(/<li\b/gu)).toHaveLength(7)
      const order = html.matchAll(/data-portrait="([^"]+)"|data-testid="arriving-work"/gu).map(([attribute, id]) => (attribute.startsWith('data-testid') ? 'arriving' : id)).toArray()
      expect(order).toEqual(['arriving', 'arriving', ids[3], 'arriving', ids[2], ids[0], ids[1]])
      // Dragging into an empty collection makes room instead of telling it is empty.
      Object.assign(arrivals, {
        dragged: 1,
        places: [],
      })
      expect(render([])).toContain('data-testid="arriving-work"')
    } finally {
      cameraPose.position = previous
      Object.assign(arrivals, {
        dragged: 0,
        places: [],
      })
    }
  })
  test('includes works that arrived since, loose, reserved or imported', () => {
    const html = render([
      samplePortraits[0],
      {
        ...samplePortraits[1],
        id: 'loose',
        hung: false,
        wallId: undefined,
      },
      {
        ...samplePortraits[2],
        id: 'reserved',
        reserved: true,
      },
      {
        ...samplePortraits[3],
        id: 'arrival',
        imported: true,
        source: new Blob([webp], {type: 'image/webp'}),
      },
    ])
    for (const id of [samplePortraits[0].id, 'loose', 'reserved', 'arrival']) {
      expect(itemOf(html, id)).toBeString()
    }
  })
  test('a default work the player hasn’t interacted with yet offers no menu, while one that arrived since does from the start', () => {
    const untouched = samplePortraits[0]
    const arrival = {
      ...samplePortraits[1],
      imported: true,
    }
    const html = render([untouched, arrival])
    // It can still be shown up close, so it is a button like the others.
    const work = itemOf(html, untouched.id)!
    expect(work).not.toContain('aria-haspopup')
    expect(work).not.toContain('aria-expanded')
    // Its title stays hidden until the player meets it, but the player brought it in.
    expect(itemOf(html, arrival.id)).toContain('aria-haspopup="menu"')
    expect(itemOf(html, arrival.id)).toContain('aria-expanded="false"')
    expect(itemOf(html, arrival.id)).toContain('aria-label="Untouched work"')
    expect(html).not.toContain(arrival.title)
  })
  test('marks the work the pause menu shows up close, and no other', () => {
    Object.assign(usePortraitSpectation.getInitialState(), {id: samplePortraits[1].id})
    const html = render(samplePortraits.slice(0, 3))
    expect(itemOf(html, samplePortraits[1].id)).toContain('aria-pressed="true"')
    for (const other of [samplePortraits[0], samplePortraits[2]]) {
      expect(itemOf(html, other.id)).toContain('aria-pressed="false"')
    }
  })
  test('only a work the player has interacted with has a tooltip, with its title, description, creator and year', () => {
    const known = {
      ...samplePortraits[0],
      interacted: true,
      year: 1924,
    }
    const untouched = samplePortraits[1]
    const html = render([known, untouched])
    const tooltipId = /\binterestfor="([^"]+)"/u.exec(itemOf(html, known.id)!)?.[1]
    expect(tooltipId).toBeString()
    expect(itemOf(html, known.id)).toContain('data-interacted="true"')
    const tooltips = html.match(/<div\b[^>]*popover="hint"[^>]*>.*?<\/div>/gu)!
    expect(tooltips).toHaveLength(1)
    expect(tooltips[0]).toContain(`id="${tooltipId}"`)
    for (const value of [known.title, known.description, known.creator, known.year]) {
      expect(tooltips[0]).toContain(String(value))
    }
    expect(itemOf(html, untouched.id)).not.toContain('interestfor')
    expect(itemOf(html, untouched.id)).toContain('data-interacted="false"')
    // The untouched work gives away nothing of its plate, not even to assistive technology.
    for (const value of [untouched.title, untouched.description, untouched.creator]) {
      expect(html).not.toContain(value)
    }
  })
  test('a tooltip is a hint that comes and goes with the interest in its work', () => {
    expect(tooltip()).toMatch(/^<div\b[^>]*\bpopover="hint"/u)
    expect(tooltip()).toContain(samplePortraits[0].description)
  })
  test('a tooltip leaves a missing year out, but not year zero', () => {
    expect(tooltip()).not.toContain('Undated')
    expect(tooltip()).not.toContain(' · ')
    expect(tooltip(0)).toContain(`<span>${samplePortraits[0].creator}</span><span aria-hidden="true"> · </span><span>0</span>`)
  })
  test('a known work nobody told anything about, like an import without a flavor text, has no tooltip', () => {
    const {creator, description, title, ...untold} = samplePortraits[0]
    const html = render([{
      ...untold,
      interacted: true,
      imported: true,
    }])
    expect(itemOf(html, untold.id)).not.toContain('interestfor')
    expect(html).not.toContain('data-testid="portrait-tooltip"')
    for (const value of [creator, description, title]) {
      expect(html).not.toContain(value)
    }
    expect(itemOf(html, untold.id)).toContain('aria-label="Untitled work"')
  })
  test('a world without works says so instead of showing an empty grid', () => {
    const html = render([])
    expect(html).toContain('data-testid="portrait-collection"')
    expect(html).toContain('No works here yet.')
    expect(html).not.toContain('<ul')
    expect(html).not.toContain('<button')
  })
})
describe('context menu', () => {
  test('lists its items in order as menu items of a popover', () => {
    const html = renderToStaticMarkup(createElement(ContextMenu, {
      label: 'Image of “Goose”',
      x: 10,
      y: 20,
      onClose: () => {},
      items: [
        {
          id: 'first',
          label: 'First',
          icon: 'download',
          onSelect: () => {},
        },
        {
          id: 'second',
          label: 'Second',
          onSelect: () => {},
        },
      ],
    }))
    expect(html).toMatch(/^<div\b[^>]*\bpopover="auto"/u)
    expect(html).toMatch(/^<div\b[^>]*\brole="menu"/u)
    expect(html).toContain('aria-label="Image of “Goose”"')
    expect(html.match(/<button\b[^>]*role="menuitem"/gu)).toHaveLength(2)
    expect(html.indexOf('data-item="first"')).toBeLessThan(html.indexOf('data-item="second"'))
    expect(html.match(/<svg\b/gu)).toHaveLength(1)
  })
})
describe('portrait export', () => {
  test('names the file after the work, without what file names may not contain', () => {
    expect(portraitFileName({title: 'His Unbothered Majesty'}, 'png')).toBe('His Unbothered Majesty.png')
    expect(portraitFileName({title: 'Much Neon. Very Cosmic.'}, 'webp')).toBe('Much Neon. Very Cosmic.webp')
    expect(portraitFileName({title: String.raw`a/b\c: d? "e" <f> |g*`}, 'png')).toBe('a b c d e f g.png')
    expect(portraitFileName({title: ' line\nbreak\tand  spaces '}, 'png')).toBe('line break and spaces.png')
    expect(portraitFileName({title: '“Quoted” – ünïcödé 🦆'}, 'webp')).toBe('“Quoted” – ünïcödé 🦆.webp')
    for (const title of ['', '   ', '...', '?/:']) {
      expect(portraitFileName({title}, 'png')).toBe('Untitled.png')
    }
    // Cut by characters as they are read, never through one, and never ending in a dot or a space.
    expect(portraitFileName({title: '🦆'.repeat(500)}, 'png')).toBe(`${'🦆'.repeat(120)}.png`)
    expect(portraitFileName({title: '👩‍🎨'.repeat(500)}, 'png')).toBe(`${'👩‍🎨'.repeat(120)}.png`)
    expect(portraitFileName({title: `${'a'.repeat(119)} bcd`}, 'png')).toBe(`${'a'.repeat(119)}.png`)
  })
  test('hands out an image that already is of the format as it is, by its signature', async () => {
    const encode = mock(async (image: Blob) => image)
    const stored = new Blob([webp], {type: 'image/webp'})
    expect(await portraitImage({source: stored}, 'webp', encode)).toBe(stored)
    // A media type that lies about the bytes is set right.
    const mislabeled = new Blob([png], {type: 'application/octet-stream'})
    const image = await portraitImage({source: mislabeled}, 'png', encode)
    expect(image.type).toBe('image/png')
    expect(await image.bytes()).toEqual(png)
    expect(encode).not.toHaveBeenCalled()
  })
  test('encodes an image of another format anew, like a default work’s JXL or a WebP asked for as PNG', async () => {
    const encoded = new Blob([png], {type: 'image/png'})
    const encode = mock(async () => encoded)
    const work = new Blob([jxl], {type: 'image/jxl'})
    expect(await portraitImage({source: work}, 'png', encode)).toBe(encoded)
    expect(encode).toHaveBeenLastCalledWith(work)
    const stored = new Blob([webp], {type: 'image/webp'})
    expect(await portraitImage({source: stored}, 'png', encode)).toBe(encoded)
    expect(encode).toHaveBeenLastCalledWith(stored)
    // A JXL that claims to be a PNG is still encoded.
    const lying = new Blob([jxl], {type: 'image/png'})
    await portraitImage({source: lying}, 'png', encode)
    expect(encode).toHaveBeenLastCalledWith(lying)
    expect(encode).toHaveBeenCalledTimes(3)
  })
  test('encodes a WebP anew without loss, at quality 1', async () => {
    const {encoded, restore} = stubCanvas()
    try {
      const image = await portraitImage({source: new Blob([jxl], {type: 'image/jxl'})}, 'webp')
      expect(image.type).toBe('image/webp')
      expect(encoded).toEqual([{
        type: 'image/webp',
        quality: 1,
      }])
    } finally {
      restore()
    }
  })
  test('loads the image of a work kept by its URL', async () => {
    const fetchSpy = spyOn(globalThis, 'fetch').mockResolvedValue(new Response(png, {headers: {'Content-Type': 'image/png'}}))
    try {
      const image = await portraitImage({source: '/art/goose.png'}, 'png')
      expect(fetchSpy).toHaveBeenCalledWith('/art/goose.png')
      expect(await image.bytes()).toEqual(png)
      fetchSpy.mockResolvedValue(new Response('', {status: 404}))
      await expect(portraitImage({source: '/art/missing.png'}, 'png')).rejects.toThrow('The artwork could not be loaded.')
    } finally {
      fetchSpy.mockRestore()
    }
  })
  test('copies the image to the clipboard as a PNG, handing it over as a promise right away', async () => {
    const descriptors = {
      navigator: Object.getOwnPropertyDescriptor(globalThis, 'navigator'),
      ClipboardItem: Object.getOwnPropertyDescriptor(globalThis, 'ClipboardItem'),
    }
    const written: Array<Array<{items: Record<string, Promise<Blob>>}>> = []
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {
        clipboard: {
          write: async (items: Array<{items: Record<string, Promise<Blob>>}>) => {
            written.push(items)
          },
        },
      },
    })
    Object.defineProperty(globalThis, 'ClipboardItem', {
      configurable: true,
      value: class {
        constructor(readonly items: Record<string, Promise<Blob>>) {}
      },
    })
    try {
      const stored = new Blob([png], {type: 'image/png'})
      await copyPortrait({source: stored})
      expect(written).toHaveLength(1)
      expect(written[0]).toHaveLength(1)
      const {items} = written[0][0]
      expect(Object.keys(items)).toEqual(['image/png'])
      expect(items['image/png']).toBeInstanceOf(Promise)
      expect(await items['image/png']).toBe(stored)
    } finally {
      for (const [key, descriptor] of Object.entries(descriptors)) {
        if (descriptor) {
          Object.defineProperty(globalThis, key, descriptor)
        } else {
          Reflect.deleteProperty(globalThis, key)
        }
      }
    }
  })
})
describe('artwork thumbnails', () => {
  test('fits the decided square in the decoded image without shrinking it, even against two edges', async () => {
    const {drawn, restore} = stubCanvas()
    try {
      const image = {
        width: 1600,
        height: 900,
      } as HTMLCanvasElement
      await makeThumbnail('/art/goose.jxl', {
        x: 0.98,
        y: 0.1,
        radius: 0.25,
      }, () => image)
      expect(drawn[0].area).toEqual([1375, 0, 225, 225, 0, 0, 225, 225])
    } finally {
      restore()
    }
  })
  test('replaces a pending middle square with the crop when it arrives, even for the same source', async () => {
    const {revoke, restore} = stubUrls()
    try {
      const pending = Promise.withResolvers<Blob>()
      const source = '/art/goose.jxl'
      const crop = {
        x: 0.65,
        y: 0.2,
        radius: 0.3,
      }
      const thumbnails = new ArtworkThumbnails(async (_, area) => (area ? new Blob([webp]) : pending.promise))
      const middle = thumbnails.get(source)
      const cropped = thumbnails.get(source, crop)
      thumbnails.retain([{
        source,
        crop,
      }])
      expect(thumbnails.get(source, crop)).toBe(cropped)
      const ready = await cropped
      pending.resolve(new Blob([webp]))
      expect(revoke.mock.calls).toEqual([[await middle]])
      expect(thumbnails.peek(source)).toBeUndefined()
      expect(thumbnails.peek(source, crop)).toBe(ready)
      expect(thumbnails.size).toBe(1)
      thumbnails.retain([{source}])
      expect(revoke).toHaveBeenCalledWith(ready)
    } finally {
      restore()
    }
  })
  test('draws a square thumbnail of the middle of the artwork as the world already decoded it, without decoding its image again', async () => {
    const {decode, drawn, encoded, restore} = stubCanvas()
    try {
      const decoded = {
        width: 3072,
        height: 2048,
      } as HTMLCanvasElement
      const thumbnail = await makeThumbnail('/art/goose.jxl', undefined, source => (source === '/art/goose.jxl' ? decoded : undefined))
      expect(thumbnail.type).toBe('image/webp')
      expect(decode).not.toHaveBeenCalled()
      expect(drawn).toEqual([{
        image: decoded,
        area: [512, 0, 2048, 2048, 0, 0, thumbnailSize, thumbnailSize],
        width: thumbnailSize,
        height: thumbnailSize,
      }])
      expect(encoded).toHaveLength(1)
    } finally {
      restore()
    }
  })
  test('decodes the image of an artwork nothing decoded yet, scaled to the thumbnail’s size, and lets go of it', async () => {
    const {bitmap, decode, drawn, restore} = stubCanvas()
    try {
      const source = new Blob([jxl], {type: 'image/jxl'})
      const thumbnail = await makeThumbnail(source, undefined, () => {})
      expect(thumbnail.type).toBe('image/webp')
      expect(decode).toHaveBeenCalledWith(source)
      expect(drawn).toEqual([{
        image: bitmap,
        area: [768, 0, 1536, 1536, 0, 0, thumbnailSize, thumbnailSize],
        width: thumbnailSize,
        height: thumbnailSize,
      }])
      expect(bitmap.close).toHaveBeenCalledTimes(1)
    } finally {
      restore()
    }
  })
  test('makes each artwork’s thumbnail once and has it ready from then on', async () => {
    const {create, restore} = stubUrls()
    try {
      const make = mock(async () => new Blob([webp], {type: 'image/webp'}))
      const thumbnails = new ArtworkThumbnails(make)
      const blob = new Blob([jxl])
      expect(thumbnails.peek('/art/goose.jxl')).toBeUndefined()
      const first = thumbnails.get('/art/goose.jxl')
      expect(thumbnails.get('/art/goose.jxl')).toBe(first)
      // Not ready before it is made.
      expect(thumbnails.peek('/art/goose.jxl')).toBeUndefined()
      expect(await first).toBe('blob:thumbnail-1')
      expect(thumbnails.peek('/art/goose.jxl')).toBe('blob:thumbnail-1')
      expect(await thumbnails.get(blob)).toBe('blob:thumbnail-2')
      expect(await thumbnails.get(blob)).toBe('blob:thumbnail-2')
      expect(make).toHaveBeenCalledTimes(2)
      expect(create).toHaveBeenCalledTimes(2)
      expect(thumbnails.size).toBe(2)
    } finally {
      restore()
    }
  })
  test('lets go of the thumbnails of works that left, also of one still being made', async () => {
    const {revoke, restore} = stubUrls()
    try {
      const pending = Promise.withResolvers<Blob>()
      const make = mock((source: Blob | string) => (source === '/slow.jxl' ? pending.promise : Promise.resolve(new Blob([webp]))))
      const thumbnails = new ArtworkThumbnails(make)
      const kept = await thumbnails.get('/kept.jxl')
      const gone = await thumbnails.get('/gone.jxl')
      const slow = thumbnails.get('/slow.jxl')
      thumbnails.retain([{source: '/kept.jxl'}])
      expect(thumbnails.size).toBe(1)
      expect(thumbnails.peek('/kept.jxl')).toBe(kept)
      expect(thumbnails.peek('/gone.jxl')).toBeUndefined()
      expect(revoke.mock.calls).toEqual([[gone]])
      // Made after all, with nobody left to show it.
      pending.resolve(new Blob([webp]))
      const late = await slow
      expect(revoke.mock.calls).toEqual([[gone], [late]])
      expect(thumbnails.peek('/slow.jxl')).toBeUndefined()
      // A work that comes back gets a new one.
      expect(await thumbnails.get('/gone.jxl')).not.toBe(gone)
      expect(make).toHaveBeenCalledTimes(4)
    } finally {
      restore()
    }
  })
  test('does not keep a failure, so the next call tries again', async () => {
    const {restore} = stubUrls()
    try {
      const make = mock(async () => new Blob([webp]))
      make.mockImplementationOnce(async () => {
        throw new Error('The artwork could not be loaded.')
      })
      const thumbnails = new ArtworkThumbnails(make)
      await expect(thumbnails.get('/art/goose.jxl')).rejects.toThrow('The artwork could not be loaded.')
      expect(thumbnails.size).toBe(0)
      expect(await thumbnails.get('/art/goose.jxl')).toBe('blob:thumbnail-1')
      expect(make).toHaveBeenCalledTimes(2)
    } finally {
      restore()
    }
  })
})
