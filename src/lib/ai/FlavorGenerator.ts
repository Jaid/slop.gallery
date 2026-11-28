import type {OpenRouterAccess} from './openRouterAccess.ts'
import type {OpenRouterProviderOptions} from '@openrouter/ai-sdk-provider'

import {jsonSchema, Output, streamText} from 'ai'

import captionImage from './captionImage.ts'
import SdkGenerator from './SdkGenerator.ts'

type GeneratedFlavor = {
  creator: string
  description: string
  title: string
  year: number
}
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
  constructor(access: OpenRouterAccess, model: string, effort: Extract<NonNullable<OpenRouterProviderOptions['reasoning']>, {effort: unknown}>['effort'] = 'low') {
    super(access)
    this.model = this.provider.chat(model, {reasoning: {effort}})
  }
  async generate(image: Blob, onPartial?: (flavor: Partial<GeneratedFlavor>) => void, signal?: AbortSignal) {
    const attachment = await captionImage(image)
    const result = streamText({
      model: this.model,
      abortSignal: signal ?? AbortSignal.timeout(90_000),
      output: this.outputShape,
      instructions: 'You are a genius flavor text writer with remarkable eloquence and distinctive humor.\n\nThe provided image will be displayed as a portrait in an art gallery game. It specifically targets an adult audience, so no need to hold back and shy away from sensitive topics. Please respond with what will be shown on the plate below the portrait. Make up something clever, entertaining and fitting based on the picture’s content or what the picture means or what it represents or subtly refers to.\n\nNo need to describe the pictorial characteristics like art style or color palette as the player is already looking at the image while your texts are displayed and optionally read aloud',
      prompt: [
        {
          role: 'user',
          content: [
            {
              type: 'file',
              data: await attachment.arrayBuffer(),
              mediaType: attachment.type,
            },
          ],
        },
      ],
    })
    for await (const partial of result.partialOutputStream) {
      onPartial?.(partial)
    }
    return result.output
  }
}
