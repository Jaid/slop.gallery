import type {NarrationCursor, NarrationTiming} from 'use-narrator/core'

import {lerp} from 'math'

/** what the subtitles show at once: words `first` up to `last` (exclusive), spanning characters `from` to `to` of the text */
export type SubtitleGroup = Range & {
  first: number
  last: number
}
export type SubtitleWordState = 'current' | 'spoken' | 'upcoming'
type Range = {
  from: number
  to: number
}

/** How long a word stays current after its end, so the highlight doesn’t flicker between words spoken in one breath. */
const wordHold = 0.12
/**
 * Splits a narration into what the subtitles show at once: one sentence at a time, or several short sentences in a row while they fit `maximumLength` characters together, but never across a line break, which sets a work’s title apart from its description without a full stop.
 * `words` are the text’s words, see `narrationWords`.
 */
export function subtitleGroups(text: string, words: ReadonlyArray<Range>, maximumLength = 56): Array<SubtitleGroup> {
  const groups: Array<SubtitleGroup> = []
  const segmenter = new Intl.Segmenter('en', {granularity: 'sentence'})
  let first = 0
  // whether a line break lies between the last group and the next sentence, which a line break ends on its own
  let parted = false
  for (const sentence of segmenter.segment(text)) {
    const end = sentence.index + sentence.segment.length
    let last = first
    while (last < words.length && words[last].from < end) {
      last++
    }
    if (last === first) {
      parted ||= sentence.segment.includes('\n')
      continue
    }
    const group = {
      first,
      last,
      from: words[first].from,
      to: words[last - 1].to,
    }
    const previous = groups.at(-1)
    if (previous && !parted && group.to - previous.from <= maximumLength) {
      previous.last = group.last
      previous.to = group.to
    } else {
      groups.push(group)
    }
    parted = sentence.segment.includes('\n')
    first = last
  }
  return groups
}

/** the group holding `word`: the first one before speech starts, the last one after it ends */
export function subtitleGroupAt(groups: ReadonlyArray<SubtitleGroup>, word: number) {
  const index = groups.findIndex(group => word < group.last)
  return index === -1 ? groups.length - 1 : index
}

/** whether a word is already spoken, being spoken or still to come */
export function subtitleWordState(index: number, cursor: NarrationCursor, timing: NarrationTiming | undefined, ended: boolean): SubtitleWordState {
  if (ended || index < cursor.word) {
    return 'spoken'
  }
  if (index > cursor.word) {
    return 'upcoming'
  }
  const end = timing?.words[index]?.end
  return cursor.seconds !== undefined && end !== undefined && cursor.seconds > end + wordHold ? 'spoken' : 'current'
}

/**
 * When each character of the text starts being spoken, so the subtitles can turn it yellow, or `undefined` without a timing.
 * Words with character spans keep them, and their characters without one, like punctuation, start with the letter before them. Words without spread their characters evenly over the word’s duration.
 */
export function letterStarts(timing: NarrationTiming | undefined, length: number): Float32Array | undefined {
  if (!timing) {
    return
  }
  const characters = timing.characters?.length === length ? timing.characters : undefined
  const starts = new Float32Array(length)
  for (const word of timing.words) {
    if (characters?.slice(word.from, word.to).some(Boolean)) {
      let previous = word.start
      for (let index = word.from; index < word.to; index++) {
        previous = characters[index]?.[0] ?? previous
        starts[index] = previous
      }
      continue
    }
    const count = word.to - word.from
    for (let index = 0; index < count; index++) {
      starts[word.from + index] = lerp(word.start, word.end, index / count)
    }
  }
  return starts
}
