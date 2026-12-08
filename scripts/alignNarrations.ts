import {tmpdir} from 'node:os'
import path from 'node:path'
import {parseArgs} from 'node:util'

import fs from 'fs-extra'

import transcriptFor from '#src/lib/audio/transcript.ts'
import {allArtworks} from '#src/portfolios/index.ts'

const root = path.resolve(import.meta.dir, '..')
const help = `Usage: bun scripts/alignNarrations.ts

Times the bundled portrait narrations letter by letter for their subtitles, with Meta’s MMS forced aligner, and writes the narration.json beside each work’s narration.opus in src/portfolios.
Rerun it whenever a bundled narration or the title or description it reads changes; test/unit/narration-timings.test.ts notices stale ones. A new narration needs its narration.json imported in its work’s meta.ts once it is written.
Needs ffmpeg and uv on PATH; scripts/lib/mmsAlign.py brings its own CPU-only Torch.`
const main = async () => {
  const narrated = allArtworks.filter(artwork => artwork.narration !== undefined)
  if (!narrated.length) {
    return 0
  }
  const folder = await fs.mkdtemp(path.join(tmpdir(), 'align-narrations-'))
  try {
    const items = await Promise.all(narrated.map(async artwork => {
      const samples = path.join(folder, `${artwork.id}.f32`)
      await Bun.$`ffmpeg -nostdin -v error -i ${artwork.narration.audio} -map 0:a:0 -ac 1 -ar 16000 -f f32le ${samples}`
      return {
        id: artwork.id,
        samples,
        text: transcriptFor(artwork),
      }
    }))
    const aligned = await Bun.$`uv run --quiet --script ${path.join(root, 'scripts/lib/mmsAlign.py')} < ${Response.json(items)}`.json() as Array<{
      characters: Array<[number, number] | null>
      id: string
    }>
    // Bun imports a narration as its file, beside which its timing goes, on one line to keep it small.
    await Promise.all(aligned.map(({id, characters}) => {
      const audio = narrated.find(artwork => artwork.id === id)!.narration.audio
      return Bun.write(path.join(path.dirname(audio), 'narration.json'), `${JSON.stringify(characters)}\n`)
    }))
    return aligned.length
  } finally {
    await fs.remove(folder)
  }
}

export default main

if (import.meta.main) {
  const {values} = parseArgs({
    args: Bun.argv.slice(2),
    options: {
      help: {
        type: 'boolean',
        short: 'h',
      },
    },
  })
  if (values.help) {
    console.log(help)
  } else {
    const count = await main()
    console.log(`Timed ${count} narrations, each into the narration.json beside it`)
  }
}
