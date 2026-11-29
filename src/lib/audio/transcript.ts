/**
 * what the narrator reads for a work: its title, if it has one, as it is written, then its description as a sentence
 *
 * A blank line sets the title apart, which the voice pauses at like after a sentence and the subtitles show on a line of its own, so the title gets no full stop it never had, while one it ends in, like any “?” or “!”, stays.
 */
export default function transcriptFor(story: {
  description: string
  title?: string
}) {
  const description = story.description.trim()
  const sentence = `${description}${/[!.?]$/.test(description) ? '' : '.'}`
  const title = story.title?.trim()
  return title ? `${title}\n\n${sentence}` : sentence
}
