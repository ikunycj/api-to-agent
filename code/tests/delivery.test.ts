import assert from 'node:assert/strict'
import test from 'node:test'
import { withTools } from '../agent28/mcp.js'
import { augment } from '../agent29/main.js'
import { runHarness } from '../agent30/main.js'
import { trace } from '../agent31/main.js'
import { authorizeTask, assertAuthorizedTool } from '../agent32/authorization.js'

test('MCP 独立进程发现工具，限定读取范围', async () => {
  await withTools(async pool => {
    const remote = pool.get('course__read_file')!
    assert.equal(await remote('README.md'), await pool.get('read_file')!('README.md'))
    await assert.rejects(remote('../README.md'), /只允许/)
  })
})
test('RAG 保留段落编号，无命中时不补写证据', () => {
  const doc = '## 简介\n\n动手实践\n\n## 路线\n\n学习工具'
  assert.equal(augment(doc, '路线').evidence, '[p4] 学习工具')
  assert.equal(augment(doc, '运维').evidence, '')
})
test('同一个循环拒绝越界调用后只执行一次读取，回填并交回摘录', async () => {
  const paths: string[] = []
  const pool = new Map([['reader', async (path: string) => { paths.push(path); return '**API to Agent** 简介' }]])
  const { task, messages, events } = await runHarness(pool, 'reader')
  assert.deepEqual(paths, ['README.md'])
  assert.deepEqual(events.filter(e => e.type === 'permission').map(e => e.detail), ['拒绝', '批准'])
  assert.equal(messages.at(-1)?.content, '**API to Agent** 简介')
  assert.equal(task.status, 'done')
})
test('步骤和读回检查不替代事实核对', () => {
  assert.equal(trace('仅起草').evaluation.passed, false)
  assert.equal(trace('新', '旧').evaluation.passed, false)
  assert.equal(trace('运维', '运维').evaluation.passed, true)
})
test('CLI 允许仓库内相对交付路径，拒绝其他文件', () => {
  const task = authorizeTask('repo', 'target', true)
  assertAuthorizedTool(task, 'write_file', { path: 'docs/describe.md' })
  assert.throws(() => assertAuthorizedTool(task, 'write_file', { path: '../describe.md' }), /超出/)
})
