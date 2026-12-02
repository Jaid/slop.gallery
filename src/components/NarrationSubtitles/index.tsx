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

/** seconds of reading lead before the first spoken word */
const lead = 0.2
/** Wait for the outgoing sentence to fade before shrinking its box. */
const leaveDuration = 260

type Size = {
  height: number
  width: number
}

/** Balanced lines can be narrower than their element. Measure the text and round up so it wraps the same way when shown. */
const measureText = (sizer: Element): Size => {
  const range = document.createRange()
  range.selectNodeContents(sizer)
  return {
    width: Math.ceil(range.getBoundingClientRect().width),
    height: sizer.getBoundingClientRect().height,
  }
}
const shrinkDelay = (size: number, leavingSize: number | undefined) => (leavingSize !== undefined && size < leavingSize ? leaveDuration : 0)
const radius = 8
/** horizontal Bézier handle lengths as fractions of the slope’s width */
export type SlopeHandles = {
  bottom: number
  top: number
}

const defaultSlope: SlopeHandles = {
  top: 0.6,
  bottom: 0.5,
}

type Tab = Size & {
  slope: number
}

const measureTab = (tab: HTMLElement, slope: HTMLElement): Tab => {
  const {width, height} = tab.getBoundingClientRect()
  return {
    width: Math.ceil(width),
    height,
    slope: slope.getBoundingClientRect().width,
  }
}
/** Keep the bust off the tab’s slope even when the current sentence is shorter than the tab. */
const measureLinesMinimum = (lines: HTMLElement, tab: Tab, speaker: HTMLElement) => {
  const {marginLeft, marginRight} = getComputedStyle(lines)
  const overhang = speaker.getBoundingClientRect().width + Number.parseFloat(getComputedStyle(speaker).right)
  return Math.ceil(tab.width + overhang - Number.parseFloat(marginLeft) - Number.parseFloat(marginRight))
}
/** Measure the tab in pixels but keep the panel edges relative so the outline follows the resize animation. */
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

/** Paint highlights between React renders so a playback tick only needs a state update when the displayed group changes. */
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
  // A font swap can change the balanced line widths without resizing their containers.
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
  // Even the hidden copies need letter spans: their widths differ slightly from plain text.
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
      {/* The box’s clip-path would cut off the speaker if it were a child. */}
      <div className={css.speaker} ref={speaker}>
        <NarratorBust className={css.bust} />
        <Branch if={source === 'audio'}><NarrationBars className={css.bars} bands={fineNarrationBands} instanceId={instanceId} status={status} statusEndsAt={statusEndsAt} /></Branch>
      </div>
      <div className={css.box} style={tabSize && {clipPath: outline(tabSize, slopeHandles)}}>
        <div className={css.tab} ref={tab}>
          <NarratorTag />
          <div className={css.slope} ref={slope} />
        </div>
        <div className={css.lines} style={linesStyle} ref={lines}>
          {/* Reuse the outgoing element so its words keep their painted colors during the fade. */}
          {(leaving !== undefined && leaving !== shown ? [leaving, shown] : [shown]).map(index => renderGroup(index, index === shown ? 'current' : 'leaving'))}
        </div>
      </div>
    </div>
    {/* Measure independently of the visible box, which may be partway through resizing. */}
    <div className={css.sizers} aria-hidden='true' ref={sizers}>
      {groups.map((group, index) => <p key={index} className={css.sizer} data-group='sizer'>
        {renderWords(group, false)}
      </p>)}
    </div>
  </section>
}
