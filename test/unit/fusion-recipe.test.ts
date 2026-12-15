import type {CanvasMaterialId} from '../../src/canvas_materials/lib/canvasMaterialIds.ts'
import type {ImageMapKind} from '../../src/canvas_materials/lib/imageMaps.ts'
import type {FusionIngredient, IngredientContribution} from '../../src/lib/gallery/fusion/FusionRecipe.ts'
import type {MoodId} from '../../src/moods/index.ts'
import type {Orb} from '../../src/orbs/index.ts'

import {describe, expect, test} from 'bun:test'

import hsl from 'okhsl'

import {pickCanvasMaterial} from '../../src/canvas_materials/lib/canvasMaterialChoice.ts'
import {pickFrame} from '../../src/frames/lib/frameChoice.ts'
import FusionRecipe, {fusionInstruction, isImage, itemIngredient, maximumIngredients, minimumIngredients, portraitIngredient} from '../../src/lib/gallery/fusion/FusionRecipe.ts'
import {moods} from '../../src/moods/index.ts'
import {frostOrb, impastoOrb, promptOrbs, spookOrb, transparentOrb} from '../../src/orbs/index.ts'
import {pickEffect} from '../../src/party_effects/lib/effectChoice.ts'

const png = Uint8Array.fromBase64('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACAQMAAABIeJ9nAAAAA1BMVEX/AAAZ4gk3AAAADElEQVQI12NgYGAAAAAEAAEnNCcKAAAAAElFTkSuQmCC')
const image = new Blob([png], {type: 'image/png'})
const hung = portraitIngredient({
  title: 'The hung portrait',
  source: image,
})
/** an item with the contributions and nothing else */
const item = (title: string, ...contributions: Array<IngredientContribution>) => itemIngredient(title, {contributions})
/** a portrait with its canvas material, if any */
const portrait = (canvasMaterial?: CanvasMaterialId) => portraitIngredient({
  source: '/work.jxl',
  ...canvasMaterial ? {canvasMaterial} : {},
})
const material = (...ingredients: Array<FusionIngredient>) => {
  const recipe = new FusionRecipe(ingredients)
  return recipe.canvasMaterial
}
const orbFinish = (orb: Orb, seed: number) => material(portrait('linen'), itemIngredient(orb.title, orb.ingredient(seed)))
/** the values the result of the ingredients sets for shader parameters of its canvas material */
const parameters = (...ingredients: Array<FusionIngredient>) => {
  const recipe = new FusionRecipe(ingredients)
  return recipe.canvasParameters
}
describe('fusion recipe', () => {
  test('has 2 to 4 ingredients, the first of them a portrait', () => {
    expect([minimumIngredients, maximumIngredients]).toEqual([2, 4])
    expect(() => new FusionRecipe([hung])).toThrow(RangeError)
    for (const count of [1, 2, 3]) {
      const recipe = new FusionRecipe([hung, ...Array.from({length: count}, (_, index) => item(`item ${index}`))])
      expect(recipe.ingredients).toHaveLength(count + 1)
    }
    expect(() => new FusionRecipe([hung, ...Array.from({length: 4}, () => item('item'))])).toThrow(RangeError)
    expect(() => new FusionRecipe([item('item'), hung])).toThrow(TypeError)
    // Portraits come after the first one, too.
    const portraits = new FusionRecipe([hung, portraitIngredient({
      title: 'A loose portrait',
      source: '/loose.jxl',
    })])
    expect(portraits.ingredients.map(ingredient => ingredient.kind)).toEqual(['portrait', 'portrait'])
    expect(portraits.unchanged).toBe(false)
  })
  test('leaves the hung portrait unchanged where its own image is the only contribution an image model could work with, like with the Transparent Orb', () => {
    expect(transparentOrb.ingredient(1)).toEqual({
      contributions: [],
      latch: 'glass',
    })
    const clear = new FusionRecipe([hung, itemIngredient(transparentOrb.title, transparentOrb.ingredient(1))])
    expect(clear.unchanged).toBe(true)
    expect(clear.looks).toEqual([{source: image}])
    expect(clear.glow).toBeUndefined()
    expect(clear.frame).toBeUndefined()
    // Neither a frame nor how an ingredient shows in the portal gives a model anything to do.
    const framed = new FusionRecipe([
      hung,
      {
        ...item('framed', {
          kind: 'frame',
          frame: 'classic',
        }),
        glow: hsl.integer(29.2, 100, 56.8),
        look: spookOrb.contents,
      },
    ])
    expect(framed.unchanged).toBe(true)
    expect(framed.frame).toBe('classic')
    const prompted = new FusionRecipe([
      hung,
      item('prompt', {
        kind: 'instruction',
        instruction: 'Make it blue.',
      }),
    ])
    expect(prompted.unchanged).toBe(false)
    const photographed = new FusionRecipe([
      hung,
      item('photograph', {
        kind: 'image',
        image: Promise.resolve(image),
      }),
    ])
    expect(photographed.unchanged).toBe(false)
  })
  test('asks to fuse several images, followed by every instruction in the order of its ingredient, and sends the instructions alone for a single image', () => {
    const several = new FusionRecipe([
      hung,
      item('second', {
        kind: 'image',
        image: '/second.jxl',
      }),
      item('prompts', {
        kind: 'instruction',
        instruction: 'Make it blue.',
      }, {
        kind: 'instruction',
        instruction: 'Make it loud.',
      }),
    ])
    expect(several.text(2)).toBe(`${fusionInstruction}\n\nMake it blue.\n\nMake it loud.`)
    expect(several.handmade).toBe('collage')
    const single = new FusionRecipe([
      hung,
      item('prompt', {
        kind: 'instruction',
        instruction: 'Make it blue.',
      }),
    ])
    expect(single.text(1)).toBe('Make it blue.')
    expect(single.handmade).toBe('mood')
  })
  test('sends every contributed image in the order of its ingredient, waiting for those still in the making, and nothing of the looks', async () => {
    const photograph = Promise.withResolvers<Blob>()
    const recipe = new FusionRecipe([
      hung,
      item('photographed', {
        kind: 'image',
        image: photograph.promise,
      }),
      {
        ...item('orb', {
          kind: 'instruction',
          instruction: 'Make it blue.',
        }),
        look: spookOrb.contents,
      },
    ])
    // The orb’s contents show in the place of its images, which it has none of; the photograph surfaces once it is made.
    expect(recipe.looks).toEqual([{source: image}, spookOrb.contents])
    expect(recipe.looks.map(isImage)).toEqual([true, false])
    expect(isImage({source: '/work.jxl'})).toBe(true)
    expect(recipe.pendingLooks).toEqual([photograph.promise])
    const content = recipe.content()
    photograph.resolve(new Blob([png], {type: 'image/png'}))
    const {images, text} = await content
    expect(images).toEqual([png, png])
    expect(text).toBe(`${fusionInstruction}\n\nMake it blue.`)
  })
  test('takes the first glow and the first contributed frame', () => {
    const ingredients: Array<FusionIngredient> = [
      hung,
      {
        ...item('plain glow'),
        glow: hsl.integer(142.5, 100, 84.4),
      },
      {
        ...item('Test Orb', {
          kind: 'frame',
          frame: 'tramp',
        }, {
          kind: 'instruction',
          instruction: 'Make it black.',
        }),
        glow: hsl.integer(0, 0, 0),
      },
      item('frame', {
        kind: 'frame',
        frame: 'coffer',
      }),
    ]
    const recipe = new FusionRecipe(ingredients)
    expect(recipe.glow).toBe(ingredients[1].glow)
    const black = new FusionRecipe([hung, ingredients[2]])
    expect(black.glow).toBe(0)
    expect(recipe.frame).toBe('tramp')
  })
  test('renders by hand only the moods of ingredients that contribute instructions, each once, and only those that change a picture', () => {
    const instructed = (title: string, mood: MoodId): FusionIngredient => ({
      ...item(title, {
        kind: 'instruction',
        instruction: 'Make it moody.',
      }),
      mood,
    })
    const recipe = new FusionRecipe([
      hung,
      // a mood without instructions stands in for nothing
      {
        ...item('silent'),
        mood: 'horror',
      },
      instructed('frosty', 'frost'),
      instructed('frosty again', 'frost'),
    ])
    expect(recipe.moods).toEqual([moods.frost])
    expect(recipe.handmade).toBe('mood')
    // The Lodge’s mood is nothing but its acoustics, which a picture has nothing of.
    expect(moods.lodge.drawsIntoArtwork).toBe(false)
    const acoustic = new FusionRecipe([hung, instructed('lodge', 'lodge')])
    expect(acoustic.moods).toEqual([])
    const stacked = new FusionRecipe([hung, instructed('spooky', 'spook'), instructed('painted', 'paint')])
    expect(stacked.moods).toEqual([moods.spook, moods.paint])
  })
  test('cannot make an instruction without a mood by hand', async () => {
    const bare = new FusionRecipe([
      hung,
      item('bare', {
        kind: 'instruction',
        instruction: 'Make it blue.',
      }),
    ])
    expect(bare.moods).toEqual([])
    await expect(bare.local()).rejects.toThrow('Nothing in this fusion can be made without AI.')
  })
  test('takes the first contributed canvas material, which gives an image model nothing to do', () => {
    const finish = (canvasMaterial: CanvasMaterialId) => item(canvasMaterial, {
      kind: 'canvasMaterial',
      canvasMaterial,
    })
    const plain = new FusionRecipe([hung, item('plain')])
    expect(plain.canvasMaterial).toBeUndefined()
    const recipe = new FusionRecipe([hung, item('plain'), finish('diamond-dust'), finish('linen')])
    expect(recipe.canvasMaterial).toBe('diamond-dust')
    const alone = new FusionRecipe([hung, finish('wax')])
    expect(alone.canvasMaterial).toBe('wax')
    expect(alone.unchanged).toBe(true)
    expect(alone.looks).toEqual([{source: image}])
  })
  test('takes the canvas material of the first portrait that has one, the hung one first, below any an item contributed', () => {
    expect(portrait('linen').contributions).toContainEqual({
      kind: 'canvasMaterial',
      canvasMaterial: 'linen',
    })
    expect(material(portrait('linen'), portrait('wax'))).toBe('linen')
    expect(material(portrait(), portrait('wax'))).toBe('wax')
    expect(material(portrait(), portrait())).toBeUndefined()
    const finished = item('orb', {
      kind: 'canvasMaterial',
      canvasMaterial: 'diamond-dust',
    })
    expect(material(portrait('linen'), portrait('wax'), finished)).toBe('diamond-dust')
    expect(material(portrait('linen'), item('plain'))).toBe('linen')
    // A material gives an image model nothing to do.
    const plain = new FusionRecipe([portrait('linen'), item('plain')])
    expect(plain.unchanged).toBe(true)
  })
  test('brings a portrait’s values for shader parameters along with its canvas material, but none along with another one', () => {
    const tiled = portraitIngredient({
      source: '/work.jxl',
      canvasMaterial: 'azulejo',
      canvasParameters: {scale: 2},
    })
    expect(tiled.contributions).toContainEqual({
      kind: 'canvasMaterial',
      canvasMaterial: 'azulejo',
      canvasParameters: {scale: 2},
    })
    const kept = new FusionRecipe([tiled, item('plain')])
    expect([kept.canvasMaterial, kept.canvasParameters]).toEqual(['azulejo', {scale: 2}])
    expect(parameters(portrait(), tiled)).toEqual({scale: 2})
    // The first portrait’s azulejo comes with the canvas material’s own tiles.
    expect(parameters(portrait('azulejo'), tiled)).toBeUndefined()
    const frosted = new FusionRecipe([tiled, item('orb', {
      kind: 'canvasMaterial',
      canvasMaterial: 'diamond-dust',
    })])
    expect([frosted.canvasMaterial, frosted.canvasParameters]).toEqual(['diamond-dust', undefined])
  })
  for (const orb of promptOrbs) {
    test(`the ${orb.title} supplies the result’s finish, the model’s prompt and the portal’s look and effect`, () => {
      const work = portraitIngredient({
        source: image,
        canvasMaterial: 'linen',
      })
      const recipe = new FusionRecipe([work, itemIngredient(orb.title, orb.ingredient(7))])
      expect(recipe.text(recipe.imageCount)).toBe(orb.prompt(7))
      expect(recipe.frame).toBe(pickFrame(7, orb.frame))
      expect(recipe.canvasMaterial).toBe(pickCanvasMaterial(7, orb.canvasMaterial))
      expect(recipe.effects).toEqual([pickEffect(7, orb.effect)])
      expect(recipe.glow).toBe(orb.color)
      expect(recipe.moods).toEqual([moods[orb.mood]])
      expect(recipe.looks).toEqual([{source: image}, orb.contents])
      expect(recipe.looks[1]).toBe(orb.contents)
      expect(recipe.latches).toEqual(['charge', 'glass'])
      // The map an orb asks for, which its own canvas material reads.
      expect(recipe.requestedMap).toBe(orb.separate?.map)
    })
  }
  test('asks the image model for the map an instruction asks for only where the result’s canvas material reads it, with the instructions for the picture alone otherwise', () => {
    const asking = (map: ImageMapKind, canvasMaterial: CanvasMaterialId) => item(`a ${map} map`, {
      kind: 'instruction',
      instruction: `Make it eerie, with a ${map} map.`,
      separate: {
        map,
        picture: 'Make it eerie.',
      },
    }, {
      kind: 'canvasMaterial',
      canvasMaterial,
    })
    const haunted = new FusionRecipe([hung, asking('ghost', 'haunted')])
    expect(haunted.requestedMap).toBe('ghost')
    expect(haunted.instructions).toEqual(['Make it eerie, with a ghost map.'])
    expect(haunted.pictureInstructions).toEqual(['Make it eerie.'])
    const lit = new FusionRecipe([hung, asking('light', 'blinking')])
    expect(lit.requestedMap).toBe('light')
    // A canvas material that reads no map of the kind, the page’s or the item’s, leaves it unasked.
    for (const unread of [new FusionRecipe([hung, asking('ghost', 'haunted')], 'linen'), new FusionRecipe([hung, asking('ghost', 'blinking')]), new FusionRecipe([hung, asking('light', 'haunted')])]) {
      expect(unread.requestedMap).toBeUndefined()
      expect(unread.instructions).toEqual(['Make it eerie.'])
    }
    // A haunted work fused without a Spook Orb asks for no new ghosts, and an instruction without a map for none.
    const inherited = new FusionRecipe([portrait('haunted'), portrait()])
    expect(inherited.requestedMap).toBeUndefined()
    const plain = new FusionRecipe([portrait('haunted'), item('plain', {
      kind: 'instruction',
      instruction: 'Make it blue.',
    })])
    expect(plain.requestedMap).toBeUndefined()
    expect(plain.instructions).toEqual(['Make it blue.'])
  })
  test('Frost, Impasto and Spook always give their own finishes and Transparent preserves the incoming finish', () => {
    for (const seed of [0, 1, 3]) {
      expect(orbFinish(frostOrb, seed)).toBe('snow-crust')
      expect(orbFinish(impastoOrb, seed)).toBe('linseed')
      expect(orbFinish(spookOrb, seed)).toBe('haunted')
      expect(orbFinish(transparentOrb, seed)).toBe('linen')
    }
  })
  test('the intro latches every ingredient on by charging up, and an orb, even the Transparent Orb, with a ping of glass', () => {
    const recipe = new FusionRecipe([hung, item('prop'), itemIngredient('Transparent Orb', transparentOrb.ingredient(7))])
    expect(recipe.latches).toEqual(['charge', 'charge', 'glass'])
  })
})
