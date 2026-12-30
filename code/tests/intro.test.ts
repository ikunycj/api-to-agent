import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { inspectBaseline } from '../agent01/main.js'
import { buildRequests } from '../agent02/main.js'
import { Conversation } from '../agent03/main.js'
import { addSystemPrompt } from '../agent04/main.js'
import { withSampling } from '../agent05/main.js'
import { completionStatus, withOutputLimit } from '../agent06/main.js'
import { readDeltas } from '../agent07/main.js'
import { requestDescription } from '../agent08/main.js'
import { fromChat, fromMessages, toChat, toMessages } from '../agent09/main.js'
import { runToolLoop } from '../agent10/main.js'
import { ToolRegistry } from '../agent11/main.js'
import { practice } from '../agent12/main.js'

test('01 检查手写稿，区分未创建、空文件和已读回', async t => {
  const root = await mkdtemp(join(tmpdir(), 'course-baseline-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  await writeFile(join(root, 'README.md'), '## 项目简介')
  assert.equal((await inspectBaseline(root)).description, null)
  await mkdir(join(root, 'docs'))
  const path = join(root, 'docs/describe.md')
  await writeFile(path, '  ')
  assert.equal((await inspectBaseline(root)).status, '简介为空')
  await writeFile(path, '手写稿')
  assert.equal((await inspectBaseline(root)).description, '手写稿')
})

test('02 同一原文分别放入三个接口的输入字段', () => {
  const { chat, responses, messages } = buildRequests('test', '原文')
  assert.equal(chat.body.messages[0].content, '原文')
  assert.equal(responses.body.input, '原文')
  assert.equal(messages.body.messages[0].content, '原文')
  assert.ok(messages.body.max_tokens > 0)
})

test('03–05 追加历史、系统要求及采样参数时保留前一轮报文', () => {
  const chat = new Conversation()
  chat.ask('原文')
  const first = chat.snapshot()
  chat.answer('草稿')
  chat.ask('依据呢？')
  const messages = addSystemPrompt(chat.snapshot(), '请引用原文')
  const request = { messages }
  assert.equal(first.length, 1)
  assert.deepEqual(messages.map(m => m.role), ['system', 'user', 'assistant', 'user'])
  assert.deepEqual(withSampling(request, { temperature: 0 }), { messages, temperature: 0 })
  assert.deepEqual(withSampling(request, { top_p: 0.9 }), { messages, top_p: 0.9 })
})

test('06 区分 HTTP 失败和生成截断', () => {
  assert.throws(() => withOutputLimit(0), /正整数/)
  assert.equal(completionStatus(200, 'length'), 'truncated')
  assert.equal(completionStatus(429, null), 'http-error')
})

test('07 跨 UTF-8 字节边界拼接 SSE，缺少结束事件或截断时失败', async () => {
  const collect = async (reason: string, end: string) => {
    const bytes = new TextEncoder().encode(
      'data: {"choices":[{"delta":{"content":"简介"}}]}\r\n\r\n' +
      `data: {"choices":[{"delta":{},"finish_reason":"${reason}"}]}\n\n` + end)
    const stream = new ReadableStream({ start(controller) {
      for (const byte of bytes) controller.enqueue(Uint8Array.of(byte))
      controller.close()
    } })
    let answer = ''
    for await (const text of readDeltas(new Response(stream))) answer += text
    return answer
  }
  const done = 'data: [DONE]\n\n'
  assert.equal(await collect('stop', done), '简介')
  await assert.rejects(collect('stop', ''), /缺少/)
  await assert.rejects(collect('length', done), /length/)
})

test('08 解析两层 JSON，拒绝错误状态、无效字段和虚构引文', async () => {
  const options = { endpoint: 'https://example.invalid', model: 'demo', apiKey: 'offline' }
  const parse = (evidence: unknown) => requestDescription('课程原文', options, async () => {
    const content = JSON.stringify({ description: '课程简介', evidence })
    return Response.json({ choices: [{ finish_reason: 'stop', message: { role: 'assistant', content } }] })
  })
  assert.equal((await parse(['原文'])).description, '课程简介')
  await assert.rejects(parse([]), /非空数组/)
  await assert.rejects(parse(['不存在']), /出自原文/)
  await assert.rejects(requestDescription('原文', options, async () => new Response('', { status: 429 })), /429/)
})

const call = { id: 'read', type: 'function', function: { name: 'read_file', arguments: '{"path":"README.md"}' } }

test('09 两种协议转换为相同内部调用，回填时保留原 ID', () => {
  const block = { type: 'tool_use', name: 'read_file', id: 'read', input: { path: 'README.md' } }
  assert.deepEqual(fromChat(call), fromMessages(block))
  assert.throws(() => fromMessages({ ...block, input: [] }), /对象参数/)
  const result = { id: 'read', content: '正文' }
  assert.deepEqual(toChat(result), { role: 'tool', tool_call_id: 'read', content: '正文' })
  assert.deepEqual(toMessages([result]), {
    role: 'user', content: [{ type: 'tool_result', tool_use_id: 'read', content: '正文' }],
  })
})

test('10 第二轮确实收到工具正文，轮数耗尽和截断都不能交付', async () => {
  const read = { choices: [{ finish_reason: 'tool_calls', message: { role: 'assistant', tool_calls: [call] } }] }
  const result = await runToolLoop('任务', async body => {
    if (body.messages.length === 1) return read
    assert.deepEqual(body.messages.at(-1), { role: 'tool', tool_call_id: 'read', content: '正文' })
    return { choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: '简介' } }] }
  }, [], async () => '正文')
  assert.equal(result.answer, '简介')
  await assert.rejects(runToolLoop('任务', async () => read, [], async () => '正文', 1), /最大循环次数/)
  const truncated = { choices: [{ ...read.choices[0], finish_reason: 'length' }] }
  await assert.rejects(runToolLoop('任务', async () => truncated, [], async () => assert.fail()), /length/)
})

test('11 两个读取逆序完成后仍按调用 ID 配对，拒绝重复 ID 和未知工具', async () => {
  const tools = new ToolRegistry()
  let finishFirst: (value: string) => void
  const first = new Promise<string>(resolve => { finishFirst = resolve })
  tools.register({ name: 'read', description: '读取', parameters: {} }, async input => {
    if (input.path === 'a') return first
    finishFirst('甲')
    return '乙'
  })
  const a = { id: 'A', name: 'read', input: { path: 'a' } }
  const b = { id: 'B', name: 'read', input: { path: 'b' } }
  const paired = await tools.runBatch([a, b])
  assert.deepEqual(paired.map(m => [m.tool_call_id, m.content]), [['A', '甲'], ['B', '乙']])
  await assert.rejects(tools.runBatch([a, a]), /重复/)
  await assert.rejects(tools.runBatch([{ ...b, name: 'unknown' }]), /未注册/)
})

test('12 仅写入审批预览里的正文，拒绝或越权不写入', async () => {
  let content = ''
  const approved = await practice(async preview => {
    if (preview.name === 'write_file') content = preview.content
    return true
  })
  assert.ok(content)
  assert.equal(approved.files['docs/describe.md'], content)
  const denied = await practice(async preview => preview.name === 'read_file')
  assert.equal(denied.decisions.at(-1)?.status, 'rejected')
  assert.deepEqual(Object.keys(denied.files), ['README.md'])
  const escaped = await practice(async preview => {
    assert.equal(preview.name, 'read_file')
    return true
  }, '../describe.md')
  assert.equal(escaped.decisions.at(-1)?.status, 'out-of-scope')
  assert.deepEqual(Object.keys(escaped.files), ['README.md'])
})
