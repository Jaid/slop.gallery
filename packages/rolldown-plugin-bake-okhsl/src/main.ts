import type {Plugin} from 'rolldown'

import rolldownBabelPlugin, {defineRolldownBabelPreset} from '@rolldown/plugin-babel'
import bakeOkhsl from 'babel-plugin-bake-okhsl'

export default function rolldownPluginBakeOkhsl(): Promise<Plugin> {
  return rolldownBabelPlugin({
    presets: [defineRolldownBabelPreset({
      preset: () => ({plugins: [bakeOkhsl]}),
      // Only modules importing okhsl go through Babel.
      rolldown: {filter: {code: /from\s*["']okhsl(?:\/integer)?["']/u}},
    })],
  })
}
