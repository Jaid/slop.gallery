import type {Plugin} from 'rolldown'

import rolldownBabelPlugin, {defineRolldownBabelPreset} from '@rolldown/plugin-babel'
import bakeBranchComponent from 'babel-plugin-bake-branch-component'

export default function rolldownPluginBakeBranchComponent(): Promise<Plugin> {
  return rolldownBabelPlugin({
    presets: [defineRolldownBabelPreset({
      preset: () => ({plugins: [bakeBranchComponent]}),
      // Only modules importing branch-component go through Babel.
      rolldown: {filter: {code: /from\s*["']branch-component["']/u}},
    })],
  })
}
