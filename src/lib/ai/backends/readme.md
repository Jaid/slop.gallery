# AI backends

Everything the gallery asks of AI goes through one `AiBackend` (`base/AiBackend.ts`): `caption` writes a work’s flavor text, `merge` makes a fusion’s result of its ingredients, `speak` reads a narration aloud and `align` times speech that came without a timing for the subtitles. `GalleryDirector` and `PortraitNarration` take the backend that `createAiBackend` (`index.ts`) picks from the page’s settings and the player’s key; `useGalleryAI` keeps it until a setting or the key really changes. What to do with the answers stays with them: `?request_minimum_time`, how long to wait, local fusions without AI, the speech cache and browser speech as a fallback.

| Backend | Picked by | Models | Key |
| - | - | - | - |
| `OpenRouterBackend` | default, `?openrouter_host` for another origin serving OpenRouter’s API, like a proxy | `?text_model` (with `?text_model_effort`), `?image_model`, `?audio_model` and `?stt_model`, each with the `?ai_tier` routing variant except the last | the player’s, only ever sent to OpenRouter itself |
| `ServiceBackend` | `?service_endpoint` | the service’s own | the service’s own |

`?service_endpoint` takes the service’s base URL, a bare host meaning HTTPS, like `?service_endpoint=slop.nas.lan`, and every OpenRouter setting goes unused with it. The narrator’s voice and character (`?narrator_voice`, `?narrator_character`, otherwise the environment seed’s picks) go to either backend. So do images of at most 2048 px on their longest edge (`maximumModelImageEdge` in `../modelImage.ts`): larger ones, like imported photos of up to 4096 px, are scaled down to a WebP first. Whether one fits is read off its header, so a merge’s PNG, JPEG or WebP that does goes as it is, without being decoded.

## Slop Gallery service

An HTTP API made for the gallery: it picks the models, writes the prompts and keeps the keys, so the page only sends what there is to work with. The endpoints lie beneath the base URL (`https://slop.nas.lan/` → `https://slop.nas.lan/api/merge`, `https://example.com/slop/` → `https://example.com/slop/api/merge`).

Every request is a `POST` of a multipart form, without credentials or headers of its own. That keeps it a simple request in CORS terms, so a service only needs `Access-Control-Allow-Origin` on its answers; a page on a public origin calling a service on a private address also needs the browser’s permission for the local network. Any status other than 2xx fails the request, and the first 2000 characters of its body end up in the error. The page gives up on a caption after 90 s, on a merge after 180 s and on speech after 90 s, aborting the request.

### `POST api/caption`

| Field | |
| - | - |
| `image` | the work’s image as a WebP of at most 2048 px on its longest edge |

Answers JSON: `{"title": …, "description": …, "creator": …, "year": …}`, a title of 2–6 words, a witty description of 1–3 short sentences, who or what made the work and the year it was made in as a guess. The page takes every field that is a non-blank string (clipped to 300, 5000 and 200 characters) or, for `year`, an integer, and leaves out the rest.

### `POST api/merge`

| Field | |
| - | - |
| `image` | 1–4 files, PNG, JPEG or WebP of at most 2048 px on their longest edge, the images the ingredients contributed in their order, the hung portrait’s first |
| `instruction` | 0 or more, the instructions the ingredients contributed, like an orb’s prompt, verbatim and in their order |
| `aspect` | width divided by height of the hung portrait, which the result should come close to |

There are always at least two images or one instruction, as a fusion with nothing to merge the hung portrait with brings it back unchanged without asking. Answers the result’s image, of any `image/*` type the browser decodes. Whatever shape it has, the result keeps it, at the area of the hung portrait’s frame.

### `POST api/speak`

| Field | |
| - | - |
| `text` | what to say |
| `voice` | the narrator’s voice, one of Gemini’s TTS voices unless `?narrator_voice` says otherwise |
| `character` | the narrator’s delivery instructions, like `dry wry narrator pleasant to listen to` |

Answers a multipart form of `audio`, an `audio/*` file the browser plays, like `audio/wav`, of at most 25 MB, and `timing`, optional JSON of when its words are spoken, in seconds into the audio:

- `{"words": [{"word": "Hello", "start": 0.1, "end": 0.4}, …]}`, the words as spoken, like from speech-to-text, which the page maps onto the text (`timingFromWords`), so they may be spelled differently or split otherwise
- `{"characters": [[0.1, 0.15], null, …]}`, one span per UTF-16 code unit of `text`, `null` for those without one, like spaces, as forced aligners tell them (`timingFromCharacters`); it takes precedence over `words`

A bare `audio/*` answer, or one whose timing can’t be read, plays all the same, with its subtitles paced by an estimate. `?request_minimum_time` holds back the speech along with its timing.

### Test service

`slop.nas.lan` (NAS `~/docker/slop_service`) is one. It captions by Gemini 4 Neon and merges by GPT Image 2.6 Sunburst, falling back to the same models on OpenRouter with a key of its own, and speaks by Gemini 3.8 Flash TTS on OpenRouter. It times the speech by ElevenLabs’ forced alignment, answering `characters` of the text as written along with its `words`, and by Grok STT 2.0 on OpenRouter, answering `words` as heard, where the alignment fails or strays from the speech.
