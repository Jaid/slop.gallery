import {parseArgs} from 'node:util'

import analyzeBaking from './lib/analyzeBaking.ts'
import {problemLists} from './lib/bakingProblems.ts'

const formats = ['markdown', 'json'] as const
const help = `Usage: bun scripts/checkBaking.ts [options]

Lists the files in src/lib/vite/bakingTargets.ts without bake potential, as they are not in the build, nothing in them bakes or the browser generates it sooner than it loads, and the files missing there, which would load sooner baked. Exits with 1 if there are any.
Builds the game without writing it, tries to bake every module in it and measures the promising ones without the baker’s sandbox, which is how long a browser with this machine’s CPU would take. Progress goes to stderr. Needs the tools of a build.

Options:
  --format <format>       markdown or json. Default: markdown
  --bandwidth <mbit>      the megabits per second the browser downloads with. Default: 100
  --latency <ms>          the milliseconds until a download starts, which counts for every snapshot, as a chunk loads its own one after another. Default: 20, like Cloudflare’s edge from Germany
  --tolerance <ms>        the milliseconds baking a file has to win or lose by to be listed. Default: 10
  --workers <count>       how many modules to try at once. Default: half of the CPU’s threads
  -h, --help              show this help`
const checkBakingOptions = {
  format: {type: 'string'},
  bandwidth: {type: 'string'},
  latency: {type: 'string'},
  tolerance: {type: 'string'},
  workers: {type: 'string'},
} as const

/** the command line options without --help, as parsed strings */
export type CheckBakingOptions = ReturnType<typeof parseArgs<{options: typeof checkBakingOptions}>>['values']

const parseNumber = (name: string, value: string, minimum: number) => {
  const number = Number(value)
  if (!value.trim() || !Number.isFinite(number) || number < minimum) {
    throw new Error(`--${name} must be a number from ${minimum} on, got “${value}”.`)
  }
  return number
}
/** Resolves with the targets without bake potential and the missing ones. */
const main = async ({bandwidth = '100', latency = '20', tolerance = '10', workers}: CheckBakingOptions = {}) => analyzeBaking({
  bandwidth: parseNumber('bandwidth', bandwidth, 0.1),
  latency: parseNumber('latency', latency, 0),
  tolerance: parseNumber('tolerance', tolerance, 0),
}, workers === undefined ? undefined : Math.floor(parseNumber('workers', workers, 1)))

export default main

if (import.meta.main) {
  const {values} = parseArgs({
    args: Bun.argv.slice(2),
    options: {
      ...checkBakingOptions,
      help: {
        type: 'boolean',
        short: 'h',
      },
    },
  })
  if (values.help) {
    console.log(help)
  } else {
    const {format = 'markdown', ...options} = values
    if (!formats.includes(format as typeof formats[number])) {
      throw new Error(`--format must be one of ${formats.join(', ')}, got “${format}”.`)
    }
    const problems = await main(options)
    console.log(format === 'json' ? JSON.stringify(problems, null, 2) : problemLists(problems))
    if (problems.missing.length || problems.useless.length) {
      process.exitCode = 1
    }
  }
}
