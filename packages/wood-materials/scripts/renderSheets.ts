import {join} from 'node:path'

import capturePage from 'capture-page'

import page from './sheet.html'

/** where tldw looks for the readme’s screenshots, which it shows by file name */
const folder = join(import.meta.dir, '../docs/tldw/screenshots')
/** the sheets by the name of their file, with the height of their page */
const sheets = {
  every_timber: 640,
  layouts_cuts_and_marks: 400,
}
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
  const file = join(folder, `${sheet}.avif`)
  // GitHub and npm don’t show JPEG XL.
  await Bun.write(file, await Bun.$`magick png:- -quality 70 avif:- < ${buffer}`.blob())
  console.log(file)
}
