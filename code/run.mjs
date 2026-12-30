import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import ts from 'typescript'

const [requestedChapter, ...args] = process.argv.slice(2)
const chapter = requestedChapter?.padStart(2, '0')
if (!chapter || !/^\d{2}$/.test(chapter) || Number(chapter) < 1 || Number(chapter) > 32) {
  console.error('用法：npm run agent:chapter -- 01..32 [章节参数]')
  process.exit(2)
}

const root = resolve(import.meta.dirname, '..')
// 沿用项目的编译配置，只编译本章入口及其依赖。
const config = ts.getParsedCommandLineOfConfigFile(resolve(root, 'code/tsconfig.json'), {}, {
  ...ts.sys,
  onUnRecoverableConfigFileDiagnostic: diagnostic => { throw new Error(String(diagnostic.messageText)) },
})
const program = ts.createProgram([resolve(root, `code/agent${chapter}/main.ts`)], config.options)
const build = program.emit()
if (build.diagnostics.length || build.emitSkipped) {
  console.error(ts.formatDiagnosticsWithColorAndContext(build.diagnostics, {
    getCurrentDirectory: ts.sys.getCurrentDirectory, getCanonicalFileName: path => path, getNewLine: () => ts.sys.newLine,
  }))
  process.exit(1)
}
const entry = resolve(root, `code/.build/agent${chapter}/main.js`)
const run = spawnSync(process.execPath, [entry, ...args], { cwd: root, stdio: 'inherit' })
process.exit(run.status ?? 1)
