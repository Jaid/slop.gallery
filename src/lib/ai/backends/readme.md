# AI backends

Everything the gallery asks of AI goes through one `AiBackend` (`base/AiBackend.ts`): `caption` writes a work’s flavor text, `merge` makes a fusion’s result of its ingredients, answering the picture first and then every map it drew of it, like the light map of a Christmas Orb’s bulbs or the ghost map of a Spook Orb’s ghosts, which `GalleryDirector` takes as the maps the recipe asked for as far as they look like them (`answerRoles` of the canvas materials’ `lib/imageMaps.ts`), `xray` paints a work’s X-ray for what the curator’s eye and the placement preview see through it with `?xray_engine=ai` (see `src/lib/xray`) and `speak` reads a narration aloud, with when its words are spoken where the backend could time them. `GalleryDirector` and `PortraitNarration` take the backend that `createAiBackend` (`index.ts`) makes of the page’s settings; `useGalleryAI` keeps it until a setting really changes. What to do with the answers stays with them: `?request_minimum_time`, how long to wait, local fusions without AI, the speech cache and browser speech as a fallback.

The gallery’s AI comes from a Slop Gallery service alone (`ServiceBackend`), which picks the models, the prompts and the narrator’s voice and keeps the keys, so the page never holds a key and sends nothing but what there is to work with. `?ai_host` takes its base URL, a bare host meaning HTTPS, like `?ai_host=localhost:3311`; without one, or for a flag or anything that is no HTTP(S) URL, it is the NAS’s, `https://slop.nas.lan/`. `?ai=false` sends nothing anywhere. Images go at most 2048 px on their longest edge (`maximumModelImageEdge` in `../modelImage.ts`): larger ones, like imported photos of up to 4096 px, are scaled down to a WebP first. The image a work’s X-ray is painted of gets no more than 1024 px (`../xrayImage.ts`), as fine as the mask it becomes, of which Muse paints an X-ray about 8 s sooner than of one with 2048 px. Whether one fits is read off its header, so a merge’s PNG, JPEG or WebP that does goes as it is, without being decoded.

## Caption language

`?language` takes `en` (English), `de` (German), `es` (Spanish), `it` (Italian), `fr` (French) or `fi` (Finnish), which goes to `caption` as `language`. The service appends one paragraph to the caption prompt, for example `Write in the user’s preferred language: German` for `?language=de`.

When the curator writes a description, the work keeps the requested language with it. For that caption alone, its narration goes to `voice` with the `language` too, which the service turns into the narrator’s delivery instructions, not into the text read aloud. The interface, intro and existing stories stay as they were. Without a supported code neither changes.

## Region of interest

When a work gets a caption (on import, interpretation or a fusion making a new image), the page posts `caption` once, and the service asks `liquid/d1.3-ultra` about the same image in parallel with the text model, streaming the crop as one more field. Neither opening the menu nor starting a fusion asks for a crop.

The service’s `cropDecision.ts` asks for a center on an 11 × 11 grid and a side length in tenths of the shorter edge. The two questions are independent. Each choice is interpolated over the winner and its immediate neighbors by their probabilities, so a second subject across the image can’t pull the crop halfway toward it. A failure or a timeout after 8 s leaves the text alone.

The collection shows the square around that point. As an ingredient is introduced, the fusion portal widens the radius 30% of the way toward the maximum before showing the circle, which leaves room for its distorted rim, while the brewing shows the square’s own circle (`avatars` in `gallery/fusion/feel.ts`). Both shift their square in at the edges rather than shrinking it (`gallery/artworkCrop.ts`). Until the crop arrives both use the middle square. The curator’s eye, which looks at a work’s middle first as it pops in, darts to the crop’s middle next if it arrived by then (`Gaze.heed`, see “The curator’s gaze” in `src/lib/rendering/readme.md`). The crop belongs to the image, not the frame: it follows a work through rehanging and reframing but never passes to a new picture. The work itself, exports and the ingredients sent for a merge stay whole.

## Slop Gallery service

An HTTP API made for the gallery: it picks the models, writes the prompts, speaks in a voice of its own and keeps the keys, so the page only sends what there is to work with. The endpoints lie beneath the base URL (`https://slop.nas.lan/` → `https://slop.nas.lan/paint`, `https://example.com/slop/` → `https://example.com/slop/paint`).

Every request is a `POST` of a multipart form, without credentials or headers of its own. That keeps it a simple request in CORS terms, so a service only needs `Access-Control-Allow-Origin` on its answers; a page on a public origin calling a service on a private address also needs the browser’s permission for the local network. Any status other than 2xx fails the request, and the first 2000 characters of its body end up in the error. The page gives up on a caption after 90 s, on a merge or an X-ray after 180 s and on speech after 90 s, aborting the request.

### `POST caption`

| Field | |
| - | - |
| `image` | the work’s image as a WebP of at most 2048 px on its longest edge |
| `language` | optional [caption language](#caption-language) code from `?language` |

Answers server-sent events (`text/event-stream`), one per field, named after it and with its value as JSON, like `event: title` and `data: "A remarkable misunderstanding"`. They may come in any order, each at most once. The page shows each as it comes and ignores unknown events.

| Event | Data |
| - | - |
| `title` | a title of 2–6 words, clipped to 300 characters |
| `description` | a witty description of 1–3 short sentences, clipped to 5000 characters |
| `creator` | who or what made the work, clipped to 200 characters |
| `year` | the year it was made in as a guess, an integer |
| `crop` | optional [region of interest](#region-of-interest), like `{"x":0.72,"y":0.35,"radius":0.4}`. `x` and `y` are fractions of width from the left and height from the top (0–1). `radius` is a fraction of **half the shorter edge** (> 0 and ≤ 1), so here the square spans 40% of that edge. |

Missing fields, blank strings and malformed crops stay unknown. An `error` event of `{"message": …}` fails the caption where the service fails after the status went out, after the fields that came before it; otherwise a failure is a status other than 2xx like for every request. An answer that is no event stream, or whose events tell no text or year, fails as well.

### `POST paint`

| Field | |
| - | - |
| `image` | 1–4 files, PNG, JPEG or WebP of at most 2048 px on their longest edge, the images the ingredients contributed in their order, the hung portrait’s first |
| `recipe` | 0 or more, the ids of the service’s recipes for the prompts the ingredients contribute, in their order, like `spook` for a Spook Orb’s |
| `seed` | the seed of the world the fusion happens in, from 0 for the default environment to 65 536, which the service rolls the recipes’ words in |
| `map` | `light` when the result needs the Christmas bulbs’ light map, `ghost` when it needs the ghost map of its ghosts, `xray` for the X-ray of a work, otherwise omitted |
| `aspect` | width divided by height of the hung portrait, which the result should come close to |

The page holds no prompt: every prompt orb names the recipe of its id (`PromptOrb.ingredient`), and the service writes the words, rolled in the world’s seed, so every fusion with an orb in one world asks in the same words, another world in others, and the default environment takes the first reading of every recipe. A recipe that draws a map (`map` of the contribution) asks for the picture in words that make room for it where the page asks for that map.

There are always at least two images or one recipe, as a fusion with nothing to merge the hung portrait with brings it back unchanged without asking, unless the page asks for nothing but the `map` of a lone image, like the X-ray of a work. A picture alone can come as an `image/*` file. A list comes as `multipart/form-data` with repeated `image` files in order: the picture first, then its requested map. Whatever shape the picture has, the result keeps it, at the area of the hung portrait’s frame. Wherever it is transparent, like a subject cut out of its background, the hung portrait’s image shows through, scaled to cover it, as it does under every backend’s answer (`encodeGeneratedImage`).

For `map=light` the service draws the picture with the Christmas bulbs off, as the Christmas Orb’s recipe asks where the light map is drawn, then draws a pixel-aligned mask of those bulbs from the finished picture alone, each in the color and brightness of its light on transparency or black, without glow. A failure of either pass fails the request. The gallery waits for the entire answer and for the light map worker to prepare its textures before the portal’s climax. Missing, unreadable or misaligned maps fail the fusion without consuming the orb.

For `map=ghost` the service paints the picture as if ghosts haunted it, its characters frightened, but without any ghost in it, as the Spook Orb’s recipe asks where the ghost map is drawn, then draws a pixel-aligned ghost map of a few ghosts that fit the finished picture, in grays on black, white where a ghost shows the most. The gallery waits for the ghost map worker to read it before the portal’s climax; a missing or unreadable ghost map, or one without any ghost, fails the fusion without consuming the orb.

For `map=xray` the service draws the picture’s X-ray: a grayscale radiograph of it as a robot’s scanners would see it, on pure black, of a wireframe over every surface, the floor’s too, the darker the less it matters or the farther it is, and the outlines of what notable things and beings hold inside, now and then with a funny but believable find, in words of the service’s own. The gallery only asks for the X-ray of a work alone: a single `image`, the work’s, with `map=xray` and neither a recipe, a seed nor an `aspect`. The service then answers the X-ray alone as an `image/*` file in the image’s own shape, which the gallery reads into a mask stretched over the work. A model only paints in ratios of its own, so the service puts an image whose shape they miss onto a black canvas of the closest one and cuts the X-ray back out of the answer.

### `POST voice`

| Field | |
| - | - |
| `text` | what to say |
| `language` | optional [caption language](#caption-language) code of a caption written in a requested language, which the narrator should speak it in |

The service speaks in a voice of its own choosing; the page has no say in it.

Always answers a multipart form of `audio`, Ogg Opus (`audio/ogg; codecs=opus`) leveled to the loudness every narration plays at, whatever model spoke it, and `timing`, where the service could time it, JSON of when its words are spoken, in seconds into the audio. The page plays them as they come, without checking or processing them:

- `words`, always there, at least one: `[{"word": "Hello", "start": 0.1, "end": 0.4}, …]`, the words as spoken, which the page maps onto the text (`timingFromWords`), so they may be spelled differently or split otherwise, like a speech model’s own words without punctuation or speech-to-text’s as heard
- `characters`, optional: `[[0.1, 0.15], null, …]`, one span per UTF-16 code unit of `text`, `null` for those without one, like spaces, as forced aligners tell them (`timingFromCharacters`); it takes precedence over `words` where it has a span for each code unit of the page’s text

Speech without `timing` plays all the same, with its subtitles paced by an estimate. `?request_minimum_time` holds back the speech along with its timing.

### The NAS’s service

`slop.nas.lan` (NAS `~/docker/slop_service`) is the default. It captions by two models, one that reports on the picture and one that writes by that report with the picture before its own eyes, for now Gemini 4 Neon and Gemini 4 Carbon on OpenRouter, and keeps their answers, so a picture seen before is captioned without asking any model, writes the orbs’ prompts by recipes of its own (`src/recipes`, [text-graph](https://github.com/Jaid/text-graph) plans keyed by the recipe’s id with the seed, text-graph’s `null` seed for the default environment), merges by Muse Image 2 at the largest size of the closest ratio it allows, like 1920 × 2400 for 4:5, falling back to the same model on OpenRouter with a key of its own, paints X-rays by Nano Banana 3 on OpenRouter alone, draws light maps and ghost maps by Nano Banana 3 and speaks by Fish Audio’s S3 Pro in its clones of Sloperator, the narrator Jaid designed in AI Studio, one for captions requested in German and one for all others, which tells when it speaks each word, answering `words` as the text writes them without punctuation. Where Fish Audio fails, it speaks by Gemini 3.8 Flash TTS directly on Google’s Gemini API in Sloperator itself, with `German speaking` (or the language’s name) as the only delivery direction for a caption written in a requested language, and times that speech by ElevenLabs’ forced alignment, answering `characters` of the text as written along with its `words`, or by Grok STT 2.0 on OpenRouter, answering `words` as heard, where the alignment fails or strays from the speech. It levels every narration to −18 LUFS, as loud as Gemini’s played, and answers it as Ogg Opus.
