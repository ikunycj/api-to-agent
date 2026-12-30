import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test, { type TestContext } from 'node:test'
import { Hooks, runReader } from '../agent13/main.js'
import { TodoWrite } from '../agent14/main.js'
import { delegate } from '../agent15/main.js'
import { buildRequest } from '../agent16/main.js'
import { compactHistory, estimateTokens } from '../agent17/main.js'
import { recall, remember } from '../agent18/main.js'
import { assembleRequest } from '../agent19/main.js'
import { recover } from '../agent20/main.js'
import { TaskBoard } from '../agent21/main.js'
import { BackgroundTasks } from '../agent22/main.js'
import { schedule, tick } from '../agent23/main.js'
import { Team } from '../agent24/main.js'
import { TeamProtocol } from '../agent25/main.js'
import { work } from '../agent26/main.js'
import { isolateDrafts } from '../agent27/main.js'

async function temporaryDirectory(t: TestContext) {
  const path = await mkdtemp(join(tmpdir(), 'agent-course-test-'))
  t.after(() => rm(path, { recursive: true, force: true }))
  return path
}

test('13 拒绝读取也有 Stop，只有成功执行的调用才有 PostToolUse', () => {
  const hooks = new Hooks()
  const events: string[] = []
  hooks.subscribe(event => events.push(event.type === 'Stop' ? event.reason : event.type))
  assert.throws(() => runReader('docs/other.md', hooks, () => assert.fail('不应读取')), /只允许/)
  const answer = runReader('README.md', hooks, () => '有依据的简介')
  assert.match(answer.answer, /有依据/)
  assert.deepEqual(events, ['PreToolUse', 'failed', 'PreToolUse', 'PostToolUse', 'stop'])
})

test('14 越过当前计划会被提醒，失败后仍可继续该项', async () => {
  const plan = new TodoWrite(['读取', '起草'])
  const skipped = await plan.run('起草', async () => assert.fail('不能先起草'))
  assert.match(skipped.reminder ?? '', /读取/)
  await assert.rejects(plan.run('读取', async () => { throw new Error('读取失败') }), /读取失败/)
  const pending = plan.run('读取', async () => '原文')
  assert.equal(plan.snapshot()[0].status, 'in_progress')
  await pending
  assert.equal(plan.snapshot()[0].status, 'completed')
})

test('15 子任务之间不共享对话历史，返回值只包含摘要', () => {
  const first = delegate('定位', '原文', messages => {
    messages.push({ role: 'assistant', content: '内部草稿' })
    return '摘要'
  })
  assert.equal(first, '摘要')
  delegate('路线', '另一段原文', messages => {
    assert.deepEqual(messages.map(message => message.content), ['路线', '另一段原文'])
    return '新摘要'
  })
})

test('16 发现技能时不读取未选中的正文，拒绝清单外的名称', async t => {
  const path = await temporaryDirectory(t)
  for (const name of ['verify', 'format']) {
    await mkdir(join(path, name))
    await writeFile(join(path, name, 'description.txt'), name)
  }
  await writeFile(join(path, 'verify', 'SKILL.md'), '逐句查证')
  const result = await buildRequest(path, 'verify', '简介')
  assert.equal(result.available.length, 2)
  assert.equal(result.messages[0].content, '逐句查证')
  await assert.rejects(buildRequest(path, '../other', '简介'), /未知技能/)
})

test('17 压缩后保留任务、进度与工具配对，证据不足时停止', () => {
  const history: Parameters<typeof compactHistory>[0] = [
    { role: 'user', content: '起草' },
    { role: 'assistant', tool_calls: [{ id: 'a', name: 'clone_repo' }] },
    { role: 'tool', tool_call_id: 'a', content: '已克隆\n日志' },
    { role: 'assistant', tool_calls: [{ id: 'b', name: 'read_file' }] },
    { role: 'tool', tool_call_id: 'b', content: '原文' + '无关'.repeat(200) },
  ]
  const next = compactHistory(history, 300, '原文')
  assert.ok(estimateTokens(next) <= 300)
  assert.deepEqual(next[0], history[0])
  assert.match(JSON.stringify(next[1]), /已克隆/)
  assert.deepEqual(next[2], history[3])
  assert.deepEqual(next[3], { role: 'tool', tool_call_id: 'b', content: 'README 摘录：原文' })
  assert.throws(() => compactHistory(history, 300, '虚构'), /依据/)
  assert.throws(() => compactHistory(history, 10, '原文'), /预算/)
})

test('18 跨会话按开关和当前原文筛选，合并相同摘录', async t => {
  const path = join(await temporaryDirectory(t), 'facts')
  const source = '定位\n学习路径'
  await remember(path, source, ['定位', '没有依据的猜测'])
  assert.deepEqual(await remember(path, source, ['定位', '学习路径']), ['定位', '学习路径'])
  assert.deepEqual(await recall(path, source, false), [])
  assert.deepEqual(await recall(path, '学习路径', true), ['学习路径'])
})

test('19 动态组装时区分系统规则和原文，停用工具与技能后不再出现', () => {
  const state = { workspace: 'course', tools: [{ name: 'read_file', description: '只读' }], memory: ['原文'] }
  const first = assembleRequest({ ...state, skill: '逐句检查' }, '简介')
  assert.match(first.messages[0].content, /read_file/)
  assert.doesNotMatch(first.messages[0].content, /原文/)
  assert.match(first.messages[1].content, /原文/)
  const next = assembleRequest({ ...state, tools: [] }, '交付')
  assert.doesNotMatch(next.messages[0].content, /read_file|逐句检查/)
})

test('20 先退避，缩短历史、提高输出上限后只交付完整结果', async () => {
  const delays: number[] = []
  let n = 0
  const result = await recover({ messages: ['任务', '日志', '原文'], max_tokens: 16 }, async body => {
    n++
    if (n === 1) return { status: 429 }
    if (n === 2) return { status: 529 }
    if (n === 3) return { status: 400, code: 'context_length_exceeded' }
    if (n === 4) return { status: 200, finish_reason: 'length', content: '残缺' }
    assert.deepEqual(body, { messages: ['任务', '原文'], max_tokens: 32 })
    return { status: 200, finish_reason: 'stop', content: '完整' }
  }, async ms => { delays.push(ms) })
  assert.deepEqual(delays, [10, 20])
  assert.equal(result.answer, '完整')
  await assert.rejects(recover({ messages: ['任务'], max_tokens: 16 },
    async () => ({ status: 429 }), async () => {}), /恢复次数耗尽/)
})

test('21 重开任务板后保留认领人，依赖完成前禁止认领下游', async t => {
  const path = join(await temporaryDirectory(t), 'board.json')
  const board = new TaskBoard(path)
  await board.create([{ id: 'read', dependsOn: [] }, { id: 'draft', dependsOn: ['read'] }])
  await board.claim('read', 'A')
  const resumed = new TaskBoard(path)
  await assert.rejects(resumed.claim('read', 'B'), /不可认领/)
  await assert.rejects(resumed.claim('draft', 'B'), /等待完成/)
  await assert.rejects(resumed.complete('read', 'B', '原文'), /自己认领/)
  await resumed.complete('read', 'A', '原文')
  await resumed.claim('draft', 'B')
  assert.equal((await resumed.list())[1].status, 'running')
})

test('22 主循环先收到编号，完成与失败通知都只消费一次', async () => {
  const jobs = new BackgroundTasks()
  const success = jobs.start(async () => '原文')
  const failure = jobs.start(async () => { throw new Error('无法读取') })
  assert.deepEqual(jobs.drain(), [])
  await jobs.join()
  const results = jobs.drain()
  assert.ok(results.some(item => item.id === success.id && 'result' in item && item.result === '原文'))
  assert.ok(results.some(item => item.id === failure.id && 'error' in item && item.error.includes('无法读取')))
  assert.deepEqual(jobs.drain(), [])
})

test('23 同日不重复注入，次日创建新会话', async t => {
  const path = join(await temporaryDirectory(t), 'job')
  await schedule(path, '核对简介', '0 9 * * *')
  assert.equal(await tick(path, new Date('2026-01-01T08:59:00Z')), null)
  const today = await tick(path, new Date('2026-01-01T09:00:00Z'))
  assert.equal(today?.messages[0].content, '核对简介')
  assert.equal(await tick(path, new Date('2026-01-01T09:00:05Z')), null)
  const tomorrow = await tick(path, new Date('2026-01-02T09:00:00Z'))
  assert.ok(tomorrow && tomorrow.session !== today?.session)
})

test('24 共享任务板允许并行执行，队友各自保留历史并发布汇报', async () => {
  const team = new Team()
  const events: string[] = []
  team.subscribe(report => events.push(report.task))
  const reader = team.teammate('A', async () => '定位')
  const writer = team.teammate('B', async () => '路线')
  team.board.push({ id: 'read', owner: 'A', status: 'pending' }, { id: 'write', owner: 'B', status: 'pending' })
  const both = Promise.all([reader.run('read'), writer.run('write')])
  assert.ok(team.board.every(task => task.status === 'running'))
  await both
  assert.deepEqual(events.sort(), ['read', 'write'])
  assert.deepEqual(reader.history, ['read', '定位'])
  assert.deepEqual(writer.history, ['write', '路线'])
})

test('25 只有接受任务的负责人能汇报，完成后拒绝重复汇报', () => {
  const team = new TeamProtocol()
  team.send({ type: 'assign', id: 'read', from: 'lead', to: 'A' })
  const report = { type: 'report', id: 'read', from: 'A', result: '原文' } as const
  assert.throws(() => team.send(report), /执行中/)
  team.send({ type: 'accept', id: 'read', from: 'A' })
  assert.throws(() => team.send({ ...report, from: 'B' }), /负责人/)
  assert.equal(team.send(report).state?.status, 'done')
  assert.throws(() => team.send(report), /执行中/)
})

test('26 并行轮询时同一任务只执行一次，依赖结果交给下游', async () => {
  const board = [{ id: 'read', dependsOn: [] }, { id: 'draft', dependsOn: ['read'] }]
  const calls: string[] = []
  const run = async (name: string, results: string[]) => {
    calls.push(name)
    if (name === 'draft') assert.deepEqual(results, ['原文'])
    return name === 'read' ? '原文' : '简介'
  }
  await Promise.all([work('A', board, run), work('B', board, run)])
  assert.deepEqual(calls, ['read', 'draft'])
})

test('27 真实的 Git worktree 写入同名文件后各自保留内容，主仓库不变', async () => {
  const { worktrees, drafts, mainStatus } = await isolateDrafts()
  assert.equal(worktrees, 3)
  assert.equal(mainStatus, '')
  assert.equal(drafts[0].output, drafts[1].output)
  assert.match(drafts[0].content, /API/)
  assert.match(drafts[1].content, /实验/)
})
