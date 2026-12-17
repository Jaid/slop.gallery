import type {Caption, CaptionOptions} from './backends/base/AiBackend.ts'
import type {CaptionLanguage} from './captionLanguage.ts'
import type {CropDecision} from './cropDecision.ts'
import type {OpenRouterAccess} from './openRouterAccess.ts'
import type {OpenRouterProviderOptions} from '@openrouter/ai-sdk-provider'

import {jsonSchema, Output, streamText} from 'ai'

import captionImage from './captionImage.ts'
import {inCaptionLanguage} from './captionLanguage.ts'
import {cropRequest, cropTimeout, readCrop} from './cropDecision.ts'
import SdkGenerator from './SdkGenerator.ts'

const captionInstructions = 'You are a genius flavor text writer with remarkable eloquence and distinctive humor.\n\nThe provided image will be displayed as a portrait in an art gallery game. It specifically targets an adult audience, so no need to hold back and shy away from sensitive topics. Please respond with what will be shown on the plate below the portrait. Make up something clever, entertaining and fitting based on the picture’s content or what the picture means or what it represents or subtly refers to.\n\nNo need to describe the pictorial characteristics like art style or color palette as the player is already looking at the image while your texts are displayed and optionally read aloud'

type Effort = Extract<NonNullable<OpenRouterProviderOptions['reasoning']>, {effort: unknown}>['effort']
type GeneratedFlavor = Omit<Caption, 'crop'>
export default class extends SdkGenerator {
  readonly model: Parameters<typeof streamText>[0]['model']
  readonly outputShape = Output.object({
    schema: jsonSchema<GeneratedFlavor>({
      type: 'object',
      properties: {
        title: {
          type: 'string',
          description: 'a creative and clever title, consisting of 2–6 words',
        },
        description: {
          type: 'string',
          description: 'a witty, entertaining gallery description in 1–3 short sentences, at most 65 words',
        },
        creator: {
          type: 'string',
          description: 'name or pseudonym or any other identifier pointing to who or what created the work',
        },
        year: {
          type: 'number',
          description: 'estimated year of creation',
        },
      },
      required: ['title', 'description', 'creator', 'year'],
      additionalProperties: false,
    }),
  })
  constructor(access: OpenRouterAccess, model: string, effort: Effort = 'low', private readonly language?: CaptionLanguage) {
    super(access)
    this.model = this.provider.chat(model, {reasoning: {effort}})
  }
  /** One encoding for both models. Whichever answers first can already update the work. */
  async generate(image: Blob, {onPartial, signal}: CaptionOptions) {
    const attachment = await captionImage(image)
    const bytes = await attachment.bytes()
    const data = bytes.toBase64()
    const cancel = new AbortController
    const cropSignal = AbortSignal.any([signal, cancel.signal, AbortSignal.timeout(cropTimeout)])
    const caption: Partial<Caption> = {}
    const update = (fields: Partial<Caption>) => {
      Object.assign(caption, fields)
      onPartial?.({...caption})
    }
    try {
      const [text] = await Promise.all([
        this.write(data, update, signal),
        this.crop(`data:${attachment.type};base64,${data}`, cropSignal).then(crop => update({crop}), (error: unknown) => {
          signal.throwIfAborted()
          if (!cancel.signal.aborted) {
            console.warn('The artwork’s crop could not be decided.', error)
          }
        }),
      ])
      return {
        ...caption,
        ...text,
      }
    } finally {
      cancel.abort()
    }
  }
  private async crop(url: string, signal: AbortSignal) {
    const response = await this.request('../alpha/decisions', {
      method: 'POST',
      body: JSON.stringify(cropRequest(url)),
      signal,
    })
    if (!response.ok) {
      throw new Error(`OpenRouter answered the crop with ${response.status}.`)
    }
    return readCrop(await response.json() as CropDecision)
  }
  private async write(data: string, onPartial: (flavor: Partial<GeneratedFlavor>) => void, signal: AbortSignal) {
    const result = streamText({
      model: this.model,
      abortSignal: signal,
      output: this.outputShape,
      instructions: inCaptionLanguage(captionInstructions, this.language),
      prompt: [
        {
          role: 'user',
          content: [
            {
              type: 'file',
              data,
              mediaType: 'image/webp',
            },
          ],
        },
      ],
    })
    for await (const partial of result.partialOutputStream) {
      onPartial(partial)
    }
    return result.output
  }
}
