import type {SubtitleGroup} from '#src/lib/audio/subtitles.ts'
import type {CSSProperties} from 'react'
import type {AudioProgress, NarrationState, NarrationTiming} from 'use-narrator/core'

import Branch from 'branch-component'
import {Fragment, useEffect, useLayoutEffect, useRef, useState} from 'react'
import {estimateTiming, narrationCursor, narrationWords} from 'use-narrator/core'

import NarrationBars from '#component/NarrationBars'
import NarratorBust from '#component/NarratorBust'
import NarratorTag from '#component/NarratorTag'
import {narrator} from '#src/lib/audio/narration.ts'
import {fineNarrationBands} from '#src/lib/audio/NarrationMeter.ts'
import {letterStarts, subtitleGroupAt, subtitleGroups, subtitleWordState} from '#src/lib/audio/subtitles.ts'

import css from './style.module.sass'

/** Seconds a sentence comes up before its first word is spoken, so reading starts with the voice. */
const lead = 0.2
/** Milliseconds a sentence takes to leave, which the box waits for before it shrinks, so the leaving sentence fades out whole within it. */
const leaveDuration = 260

type Size = {
  height: number
  width: number
}

/** the size a sentence’s lines take: as wide as its longest line, which `text-wrap: balance` keeps narrower than its box, rounded up so the same lines fit again */
const measureText = (sizer: Element): Size => {
  const range = document.createRange()
  range.selectNodeContents(sizer)
  return {
    width: Math.ceil(range.getBoundingClientRect().width),
    height: sizer.getBoundingClientRect().height,
  }
}
/** how long the box waits before it moves on to `size` on one axis: until the leaving sentence is gone where it shrinks, not at all where it grows */
const shrinkDelay = (size: number, leavingSize: number | undefined) => (leavingSize !== undefined && size < leavingSize ? leaveDuration : 0)
/** Pixels of the box’s rounded corners. */
const radius = 8
/** How far the slope’s handles reach along the edges it joins, as shares of its width: at its top along the tab’s, at its foot along the panel’s. The longer one stays flat longer at its end; half each would make an even S. */
export type SlopeHandles = {
  bottom: number
  top: number
}

/** flat a little longer where it leaves the tab than where it lands on the panel (Jaid’s pick in the simulation, 28.11.2026) */
const defaultSlope: SlopeHandles = {
  top: 0.6,
  bottom: 0.5,
}

type Tab = Size & {
  /** the width of the slope at the tab’s end, down which its top runs into the panel’s */
  slope: number
}

/** the tab’s size with its slope, its width rounded up so the outline covers it */
const measureTab = (tab: HTMLElement, slope: HTMLElement): Tab => {
  const {width, height} = tab.getBoundingClientRect()
  return {
    width: Math.ceil(width),
    height,
    slope: slope.getBoundingClientRect().width,
  }
}
/** the narrowest the lines may get: their panel reaches past the tab and its slope by the speaker standing on it, out to its inset from the panel’s right edge, so the bust never stands on the slope */
const measureLinesMinimum = (lines: HTMLElement, tab: Tab, speaker: HTMLElement) => {
  const {marginLeft, marginRight} = getComputedStyle(lines)
  const overhang = speaker.getBoundingClientRect().width + Number.parseFloat(getComputedStyle(speaker).right)
  return Math.ceil(tab.width + overhang - Number.parseFloat(marginLeft) - Number.parseFloat(marginRight))
}
/** the box’s outline, the tab standing on the panel’s top left and running down its slope into the panel’s top edge: the tab in pixels, the panel’s edges in percent, so they follow the box while it resizes */
const outline = (tab: Tab, handles: SlopeHandles) => {
  const corner = `${radius}px`
  const start = tab.width - tab.slope
  return `shape(from 0 ${corner}, arc to ${corner} 0 of ${corner} cw, hline to ${start}px, curve to ${tab.width}px ${tab.height}px with ${start + tab.slope * handles.top}px 0 / ${tab.width - tab.slope * handles.bottom}px ${tab.height}px, hline to calc(100% - ${corner}), arc to 100% ${tab.height + radius}px of ${corner} cw, vline to calc(100% - ${corner}), arc to calc(100% - ${corner}) 100% of ${corner} cw, hline to ${corner}, arc to 0 calc(100% - ${corner}) of ${corner} cw, close)`
}

type Props = {
  narration: Pick<NarrationState, 'instanceId' | 'source' | 'status' | 'statusEndsAt' | 'timing'> & {text: string}
  /** where playback stands, read every frame; the app narrator’s progress of `narration` by default, a scrubbable source in previews */
  progress?: () => AudioProgress | undefined
  /** how the tab’s slope runs into the panel, for previews tuning it */
  slope?: SlopeHandles
}

/**
 * The narration’s text, one sentence (or a run of short ones) at a time, on a dark panel with the narrator’s tag in a tab on its top left and the narrator’s bust standing on its top right, a recording’s spectrum in nine bands coming out of the panel in front of its chest. Spoken words turn yellow letter by letter, at the letters’ own times where the timing has them and spread over their word’s duration otherwise.
 * Reads the playback position every frame and paints the words directly, so React only renders when the sentence changes.
 */
export default function NarrationSubtitles({narration: {instanceId, source, status, statusEndsAt, text, timing}, progress: readProgress, slope: slopeHandles = defaultSlope}: Props) {
  const words = narrationWords(text)
  const groups = subtitleGroups(text, words)
  const ended = status === 'after'
  const container = useRef<HTMLElement>(null)
  const sizers = useRef<HTMLDivElement>(null)
  const tab = useRef<HTMLDivElement>(null)
  const slope = useRef<HTMLDivElement>(null)
  const speaker = useRef<HTMLDivElement>(null)
  const lines = useRef<HTMLDivElement>(null)
  const shownRef = useRef(0)
  const [shown, setShown] = useState(0)
  const [leaving, setLeaving] = useState<number>()
  const [sizes, setSizes] = useState<ReadonlyArray<Size>>([])
  const [tabSize, setTabSize] = useState<Tab>()
  const [linesMinimum, setLinesMinimum] = useState(0)
  useEffect(() => {
    let frame = 0
    // Audio without a timing still gets paced subtitles, from an estimate over its duration.
    let estimate: NarrationTiming | undefined
    let starts: Float32Array | undefined
    let startsOf: NarrationTiming | undefined
    const paint = () => {
      frame = requestAnimationFrame(paint)
      const element = container.current
      if (!element) {
        return
      }
      const progress = readProgress ? readProgress() : narrator.progress(instanceId)
      const timeline = progress !== undefined && 'seconds' in progress
      if (!timing && timeline && progress.duration && !estimate) {
        estimate = estimateTiming(text, progress.duration)
      }
      const used = timing ?? estimate
      if (used !== startsOf) {
        starts = letterStarts(used, text.length)
        startsOf = used
      }
      const cursor = narrationCursor(words, progress, used)
      const ahead = timeline ? narrationCursor(words, {
        ...progress,
        seconds: progress.seconds + lead,
      }, used) : cursor
      const group = ended ? groups.length - 1 : subtitleGroupAt(groups, ahead.word)
      if (group !== shownRef.current) {
        setLeaving(shownRef.current)
        shownRef.current = group
        setShown(group)
      }
      for (const word of element.querySelectorAll<HTMLElement>('[data-group="leaving"] [data-word]')) {
        word.dataset.state = 'spoken'
      }
      for (const word of element.querySelectorAll<HTMLElement>('[data-group="current"] [data-word]')) {
        const index = Number(word.dataset.word)
        const state = subtitleWordState(index, cursor, used, ended)
        if (word.dataset.state !== state) {
          word.dataset.state = state
        }
        if (state !== 'current') {
          continue
        }
        // Native speech has no timeline, so its current word turns yellow as a whole.
        for (const letter of word.querySelectorAll<HTMLElement>('[data-letter]')) {
          letter.toggleAttribute('data-spoken', !starts || cursor.seconds === undefined || starts[Number(letter.dataset.letter)] <= cursor.seconds)
        }
      }
    }
    paint()
    return () => cancelAnimationFrame(frame)
  }, [ended, groups, instanceId, readProgress, text, timing, words])
  // Measures every sentence’s hidden copy, the tab and the speaker whenever one of them changes its size (the bust’s picture loads, say), the fonts load or the text changes, before the box is painted at a size or in a shape that wasn’t measured. Only a change in what was measured renders again.
  useLayoutEffect(() => {
    const layer = sizers.current!
    const measure = () => {
      const measured = Array.from(layer.children, measureText)
      setSizes(previous => (measured.length === previous.length && measured.every((size, index) => size.width === previous[index].width && size.height === previous[index].height) ? previous : measured))
      const measuredTab = measureTab(tab.current!, slope.current!)
      setTabSize(previous => (previous?.width === measuredTab.width && previous.height === measuredTab.height && previous.slope === measuredTab.slope ? previous : measuredTab))
      setLinesMinimum(measureLinesMinimum(lines.current!, measuredTab, speaker.current!))
    }
    measure()
    const observer = new ResizeObserver(measure)
    for (const element of [...layer.children, tab.current!, speaker.current!]) {
      observer.observe(element)
    }
    document.fonts.addEventListener('loadingdone', measure)
    return () => {
      observer.disconnect()
      document.fonts.removeEventListener('loadingdone', measure)
    }
  }, [groups])
  // The current sentence’s measured size, so the box grows and shrinks from one sentence to the next. It’s never too narrow for the tab, so the width moves on from the one the box really has.
  const size = sizes.at(shown)
  const leavingSize = leaving === undefined || leaving === shown ? undefined : sizes.at(leaving)
  let linesStyle: CSSProperties | undefined
  if (size) {
    const width = Math.max(size.width, linesMinimum)
    const leavingWidth = leavingSize && Math.max(leavingSize.width, linesMinimum)
    linesStyle = {
      width,
      height: size.height,
      transitionDelay: `${shrinkDelay(width, leavingWidth)}ms, ${shrinkDelay(size.height, leavingSize?.height)}ms`,
    }
  }
  // A hidden copy takes the same markup down to the letters, which makes words a fraction of a pixel wider than plain text, just without anything for the paint loop to find.
  const renderWords = (group: SubtitleGroup, painted: boolean) => words.slice(group.first, group.last).map((word, order) => {
    const token = text.slice(word.from, word.to)
    let offset = word.from
    const letters = Array.from(token, character => {
      const at = offset
      offset += character.length
      return <span key={at} className={css.letter} data-letter={painted ? at : undefined}>{character}</span>
    })
    return <Fragment key={word.from}>
      {order ? ' ' : null}
      <span className={css.word} data-word={painted ? group.first + order : undefined} style={painted ? {animationDelay: `${order * 24}ms`} : undefined}>
        {letters}
      </span>
    </Fragment>
  })
  const renderGroup = (index: number, role: 'current' | 'leaving') => <p
    key={index}
    className={css.group}
    data-group={role}
    style={{
      width: sizes.at(index)?.width,
      animationDuration: role === 'leaving' ? `${leaveDuration}ms` : undefined,
    }}
    onAnimationEnd={event => {
      if (role === 'leaving' && event.target === event.currentTarget) {
        setLeaving(undefined)
      }
    }}
  >
    {renderWords(groups[index], true)}
  </p>
  return <section className={css.container} aria-label='Subtitles' data-ended={ended} data-testid='narration-subtitles' ref={container}>
    <div className={css.frame}>
      {/* the bust and the spectrum coming out of the panel in front of its chest, outside the box, whose outline would clip them */}
      <div className={css.speaker} ref={speaker}>
        <NarratorBust className={css.bust} />
        <Branch if={source === 'audio'}><NarrationBars className={css.bars} bands={fineNarrationBands} instanceId={instanceId} status={status} statusEndsAt={statusEndsAt} /></Branch>
      </div>
      <div className={css.box} style={tabSize && {clipPath: outline(tabSize, slopeHandles)}}>
        <div className={css.tab} ref={tab}>
          <NarratorTag />
          {/* the room the outline’s slope takes, which comes from its width */}
          <div className={css.slope} ref={slope} />
        </div>
        <div className={css.lines} style={linesStyle} ref={lines}>
          {/* One keyed list, so the sentence that starts leaving keeps its element and the colors the paint loop gave its words, instead of coming back white for a frame. */}
          {(leaving !== undefined && leaving !== shown ? [leaving, shown] : [shown]).map(index => renderGroup(index, index === shown ? 'current' : 'leaving'))}
        </div>
      </div>
    </div>
    {/* Hidden copies of every sentence, laid out in all the room the box may take, so their sizes don’t depend on the box’s current one. */}
    <div className={css.sizers} aria-hidden='true' ref={sizers}>
      {groups.map((group, index) => <p key={index} className={css.sizer} data-group='sizer'>
        {renderWords(group, false)}
      </p>)}
    </div>
  </section>
}
