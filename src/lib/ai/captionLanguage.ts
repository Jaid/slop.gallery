/** The languages `?language` can ask the curator to write in, named in English for the caption prompt. */
const languages = {
  en: 'English',
  de: 'German',
  es: 'Spanish',
  it: 'Italian',
  fr: 'French',
  fi: 'Finnish',
} as const
export type CaptionLanguage = keyof typeof languages

export function readCaptionLanguage(value: unknown): CaptionLanguage | undefined {
  return typeof value === 'string' && Object.hasOwn(languages, value) ? value as CaptionLanguage : undefined
}

/** Without a preference, leave the original prompt untouched. */
export function inCaptionLanguage(instructions: string, language: CaptionLanguage | undefined) {
  return language ? `${instructions}\n\nWrite in the user’s preferred language: ${languages[language]}` : instructions
}
