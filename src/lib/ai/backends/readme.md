# AI backends

Everything the gallery asks of AI goes through one `AiBackend` (`base/AiBackend.ts`): `caption` writes a work’s flavor text, `merge` makes a fusion’s result of its ingredients, answering every image the model drew, like a Christmas Orb’s picture and the light map of its bulbs or a Spook Orb’s and the ghost map of its ghosts, which `GalleryDirector` tells apart by the maps the recipe asked for (`answerRoles` of the canvas materials’ `lib/imageMaps.ts`), `xray` paints a work’s X-ray for what the curator’s eye and the placement preview see through it with `?xray_engine=ai` (see `src/lib/xray`), `speak` reads a narration aloud and `align` times speech that came without a timing for the subtitles. `GalleryDirector` and `PortraitNarration` take the backend that `createAiBackend` (`index.ts`) picks from the page’s settings, the player’s key and what serves `?ai_host`; `useGalleryAI` keeps it until a setting or the key really changes. What to do with the answers stays with them: `?request_minimum_time`, how long to wait, local fusions without AI, the speech cache and browser speech as a fallback.

| Backend | Picked by | Models | Key |
| - | - | - | - |
| `OpenRouterBackend` | default, or `?ai_host` where it is a server of OpenRouter’s API, like a proxy | `?text_model` (with `?text_model_effort`), `?image_model` for merges and X-rays, `?audio_model` and `?stt_model`, each with the `?ai_tier` routing variant except the last | the player’s, only ever sent to OpenRouter itself |
| `ServiceBackend` | `?ai_host` where it is a Slop Gallery service | the service’s own | the service’s own |

`?ai_host` takes the base URL of either, a bare host meaning HTTPS, like `?ai_host=slop.nas.lan` or `?ai_host=openrouter.nas.lan`. A server of OpenRouter’s API serves it beneath `api/` (`https://example.com/openrouter/` → `https://example.com/openrouter/api/v1/chat/completions`) and never gets the player’s key, which only goes to OpenRouter itself, so it has to add its own. With a Slop Gallery service, every OpenRouter setting goes unused. The narrator’s voice and character (`?narrator_voice`, `?narrator_character`, otherwise the environment seed’s picks) go to either backend. So do images of at most 2048 px on their longest edge (`maximumModelImageEdge` in `../modelImage.ts`): larger ones, like imported photos of up to 4096 px, are scaled down to a WebP first. The image a work’s X-ray is painted of gets no more than 1024 px (`../xrayImage.ts`), as fine as the mask it becomes, of which Muse paints an X-ray about 8 s sooner than of one with 2048 px. Whether one fits is read off its header, so a merge’s PNG, JPEG or WebP that does goes as it is, without being decoded.

## Caption language

`?language` takes `en` (English), `de` (German), `es` (Spanish), `it` (Italian), `fr` (French) or `fi` (Finnish). Both backends append one paragraph to the caption prompt, for example `Write in the user’s preferred language: German` for `?language=de`.

When the curator writes a description, the work keeps the requested language with it. For that caption alone, both backends append `, German speaking` (or the corresponding language) to the narrator’s delivery instructions, not to the text read aloud. The interface, intro and existing stories stay as they were. Without a supported code neither prompt changes.

## Region of interest

When a work gets a caption (on import, interpretation or a fusion making a new image), the same image goes to `liquid/d1.3-ultra` in parallel with the text model. The OpenRouter backend asks `api/alpha/decisions` directly, without a tier variant, using the same host and key rules as for chat. In service mode the page only posts `caption` once. The service asks Liquid and streams the crop as one more field. Neither opening the menu nor starting a fusion asks for a crop.

`cropDecision.ts` (in `src/lib/ai` here and `src` in Slop Service) asks for a center on an 11 × 11 grid and a side length in tenths of the shorter edge. The two questions are independent. Each choice is interpolated over the winner and its immediate neighbors by their probabilities, so a second subject across the image can’t pull the crop halfway toward it. A failure or a timeout after 8 s leaves the text alone.

The collection shows the square around that point. To leave room for its distorted rim, the fusion portal widens the radius 30% of the way toward the maximum (`avatarRoom` in `gallery/fusion/feel.ts`) before showing the circle. Both shift their square in at the edges rather than shrinking it (`gallery/artworkCrop.ts`). Until the crop arrives both use the middle square. The curator’s eye, which looks at a work’s middle first as it pops in, darts to the crop’s middle next if it arrived by then (`Gaze.heed`, see “The curator’s gaze” in `src/lib/rendering/readme.md`). The crop belongs to the image, not the frame: it follows a work through rehanging and reframing but never passes to a new picture. The work itself, exports and the ingredients sent for a merge stay whole.

## Identification

Which of the two serves `?ai_host`, the session asks as it starts (`identifyEngine` in `identifyEngine.ts`, asked by `useGalleryAI` once per host): a `GET` of the base URL with `Accept: application/json` as its only header, which keeps it a simple request in CORS terms. A Slop Gallery service answers JSON naming its engine, `{"engine": "slop-gallery-service", …}`; anything else makes the host a server of OpenRouter’s API, whether it answers otherwise, fails, can’t be read for CORS, like OpenRouter itself, or takes longer than 5 s. Without `?ai_host`, or with `?ai=false`, nothing is asked. The loading screen stays until the answer is there, so nothing asks for AI before the backend is known, and the AI section of the menu shows nothing meanwhile. Telemetry logs the answer as `gallery.ai.identified`.

## Slop Gallery service

An HTTP API made for the gallery: it picks the models, writes the prompts and keeps the keys, so the page only sends what there is to work with. The endpoints lie beneath the base URL (`https://slop.nas.lan/` → `https://slop.nas.lan/paint`, `https://example.com/slop/` → `https://example.com/slop/paint`), which itself answers the [identification](#identification).

Every other request is a `POST` of a multipart form, without credentials or headers of its own. That keeps it a simple request in CORS terms, so a service only needs `Access-Control-Allow-Origin` on its answers; a page on a public origin calling a service on a private address also needs the browser’s permission for the local network. Any status other than 2xx fails the request, and the first 2000 characters of its body end up in the error. The page gives up on a caption after 90 s, on a merge or an X-ray after 180 s and on speech after 90 s, aborting the request.

### `GET` (the base URL)

Answers JSON with `"engine": "slop-gallery-service"` to a request accepting `application/json`, whatever else it tells, like the models it asks. A browser opening it may get something else, like a page telling what the service does.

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
| `instruction` | 0 or more, the ingredients’ instructions for the picture alone, in their order |
| `map` | `light` when the result needs the Christmas bulbs’ light map, `ghost` when it needs the ghost map of its ghosts, `xray` for the X-ray of a work, otherwise omitted |
| `aspect` | width divided by height of the hung portrait, which the result should come close to |

There are always at least two images or one instruction, as a fusion with nothing to merge the hung portrait with brings it back unchanged without asking, unless the page asks for nothing but the `map` of a lone image, like the X-ray of a work. A picture alone can come as an `image/*` file. A list comes as `multipart/form-data` with repeated `image` files in order: the picture first, then its requested map. Whatever shape the picture has, the result keeps it, at the area of the hung portrait’s frame. Wherever it is transparent, like a subject cut out of its background, the hung portrait’s image shows through, scaled to cover it, as it does under every backend’s answer (`encodeGeneratedImage`).

For `map=light` the service draws the picture with the Christmas bulbs off, then draws a pixel-aligned mask of those bulbs from the finished picture alone, each in the color and brightness of its light on transparency or black, without glow. A failure of either pass fails the request. The gallery waits for the entire answer and for the light map worker to prepare its textures before the portal’s climax. Missing, unreadable or misaligned maps fail the fusion without consuming the orb. The direct OpenRouter backend asks for both images in one prompt instead.

For `map=ghost` the service paints the picture as if ghosts haunted it, its characters frightened, but without any ghost in it, as the Spook Orb’s instruction for the picture alone asks, then draws a pixel-aligned ghost map of a few ghosts that fit the finished picture, in grays on black, white where a ghost shows the most. The gallery waits for the ghost map worker to read it before the portal’s climax; a missing or unreadable ghost map, or one without any ghost, fails the fusion without consuming the orb.

For `map=xray` the service draws the picture’s X-ray: a grayscale radiograph of it as a robot’s scanners would see it, on pure black, of a wireframe over every surface, the floor’s too, the darker the less it matters or the farther it is, and the outlines of what notable things and beings hold inside, now and then with a funny but believable find (the gallery’s own words for OpenRouter are in `../xrayPrompt.ts`). The gallery only asks for the X-ray of a work alone: a single `image`, the work’s, with `map=xray` and neither an instruction nor an `aspect`. The service then answers the X-ray alone as an `image/*` file in the image’s own shape, which the gallery reads into a mask stretched over the work. A model only paints in ratios of its own, so the service puts an image whose shape they miss onto a black canvas of the closest one and cuts the X-ray back out of the answer, as `OpenRouterBackend` does (`../letterbox.ts`).

### `POST voice`

| Field | |
| - | - |
| `text` | what to say |
| `voice` | the narrator’s voice, one of Gemini’s TTS voices unless `?narrator_voice` says otherwise |
| `character` | the narrator’s delivery instructions, including any [caption language](#caption-language) suffix, like `deadpan wry narration pleasant to listen to, German speaking` |

Answers a multipart form of `audio`, an `audio/*` file the browser plays, like `audio/wav`, of at most 25 MB, and `timing`, optional JSON of when its words are spoken, in seconds into the audio:

- `{"words": [{"word": "Hello", "start": 0.1, "end": 0.4}, …]}`, the words as spoken, like from speech-to-text, which the page maps onto the text (`timingFromWords`), so they may be spelled differently or split otherwise
- `{"characters": [[0.1, 0.15], null, …]}`, one span per UTF-16 code unit of `text`, `null` for those without one, like spaces, as forced aligners tell them (`timingFromCharacters`); it takes precedence over `words`

A bare `audio/*` answer, or one whose timing can’t be read, plays all the same, with its subtitles paced by an estimate. `?request_minimum_time` holds back the speech along with its timing.

### Test service

`slop.nas.lan` (NAS `~/docker/slop_service`) is one. It captions by Gemini 4 Neon on OpenRouter, merges by Muse Image 2 at the largest size of the closest ratio it allows, like 1920 × 2400 for 4:5, falling back to the same model on OpenRouter with a key of its own, paints X-rays by Nano Banana 3 on OpenRouter alone, draws light maps and ghost maps by Nano Banana 3 and speaks by Gemini 3.8 Flash TTS on OpenRouter. It times the speech by ElevenLabs’ forced alignment, answering `characters` of the text as written along with its `words`, and by Grok STT 2.0 on OpenRouter, answering `words` as heard, where the alignment fails or strays from the speech.
