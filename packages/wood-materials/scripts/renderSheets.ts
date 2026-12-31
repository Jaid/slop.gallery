import {join} from 'node:path'

import capturePage from 'capture-page'

import page from './sheet.html'

// Keep the sheets outside tldw’s auto-discovered screenshots so screenshots.md can supply the alt text.
const folder = join(import.meta.dir, '../docs/sheets')
/** the sheets by the name of their file, with the height of their page */
const sheets = {
  every_timber: 640,
  layouts_cuts_and_marks: 400,
}
await Bun.$`mkdir -p ${folder}`
await using server = Bun.serve({
  development: false,
  port: 0,
  routes: {'/': page},
})
for (const [sheet, height] of Object.entries(sheets)) {
  const {buffer} = await capturePage(`${server.url}?sheet=${sheet}`, {
    args: ['--enable-unsafe-webgpu'],
    body: false,
    browser: Bun.env.BROWSER,
    deviceScaleFactor: 2,
    height,
    hook: tab => {
      tab.on('pageerror', error => console.error(error))
    },
    timeout: 60_000,
    wait: {selector: 'body[data-drawn]'},
    width: 1600,
  })
  const file = join(folder, `${sheet}.jxl`)
  await Bun.$`cjxl - ${file} --effort 10 --brotli_effort 11 --distance 1 < ${buffer}`.quiet()
  console.log(file)
}
