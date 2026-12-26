const {spawnSync} = require('node:child_process')
const {resolve} = require('node:path')

const suites = ['records', 'features', 'lifecycle', 'navigation', 'locales', 'punctuation',
  'dock', 'header', 'liquid', 'press', 'switches', 'popup', 'popup_stress', 'transitions', 'actions', 'background', 'long_lists', 'gestures',
  'pickers', 'keyboard']
const failed = []
for (const name of suites) {
  console.log('\n▶ ' + name)
  const result = spawnSync(process.execPath, [resolve(__dirname, name+'.cjs')], {
    cwd: resolve(__dirname, '..'), stdio: 'inherit', timeout: 120000
  })
  if (result.error) console.error(result.error)
  if (result.status !== 0) failed.push(name)
}
if (failed.length) {
  console.error('Failed suites', failed.join(', '))
  process.exitCode=1
} else console.log('\nAll '+suites.length+' browser suites passed')
