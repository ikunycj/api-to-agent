import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createServer } from 'node:http'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import test from 'node:test'
import { runAgent } from '../agent32/main.js'
import type { ChatMessage, ToolCall } from '../agent32/chat.js'
import type { FunctionToolDefinition } from '../agent32/chat.js'

async function createRepo(root: string): Promise<string> {
  const repository = resolve(root, 'source')
  await import('node:fs/promises').then(fs => fs.mkdir(repository))
  await writeFile(resolve(repository, 'README.md'), '# Fixture\n\n这是一个用于验证 CLI Agent 的 TypeScript 示例项目。\n')
  execFileSync('git', ['init', '-b', 'main'], { cwd: repository, stdio: 'pipe' })
  execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', 'add', '.'], { cwd: repository, stdio: 'pipe' })
  execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', 'commit', '-m', 'fixture'], { cwd: repository, stdio: 'pipe' })
  return repository
}

function scriptedRequest(mode: 'success' | 'out-of-scope'): (messages: ChatMessage[], tools: FunctionToolDefinition[]) => Promise<unknown> {
  let turn = 0
  return async messages => {
    turn++
    const toolCall = (id: string, name: string, input: Record<string, unknown>): ToolCall => ({ id, type: 'function', function: { name, arguments: JSON.stringify(input) } })
    if (turn === 1) return { choices: [{ message: { role: 'assistant', content: null, tool_calls: [toolCall('clone', 'clone_repo', { repository: process.env.TEST_REPOSITORY, target: process.env.TEST_TARGET })] }, finish_reason: 'tool_calls' }] }
    if (turn === 2) return { choices: [{ message: { role: 'assistant', content: null, tool_calls: [toolCall('readme', 'read_file', { path: resolve(process.env.TEST_TARGET!, 'README.md') })] }, finish_reason: 'tool_calls' }] }
    if (turn === 3 && mode === 'out-of-scope') return { choices: [{ message: { role: 'assistant', content: null, tool_calls: [toolCall('escape', 'write_file', { path: resolve(process.env.TEST_TARGET!, 'outside.md'), content: '不允许写出目标文件。' })] }, finish_reason: 'tool_calls' }] }
    if (turn === 3) {
      let readme = ''
      for (let index = messages.length - 1; index >= 0; index--) {
        const message = messages[index]!
        if (message.role === 'tool' && message.tool_call_id === 'readme') { readme = message.content ?? ''; break }
      }
      return { choices: [{ message: { role: 'assistant', content: null, tool_calls: [toolCall('write', 'write_file', {
        path: resolve(process.env.TEST_TARGET!, 'docs/describe.md'), content: `项目简介：${readme.replaceAll('\n', ' ').trim()}`,
      })] }, finish_reason: 'tool_calls' }] }
    }
    return { choices: [{ message: { role: 'assistant', content: '交付完成。' }, finish_reason: 'stop' }] }
  }
}

test('agent32 从本地 Git 仓库读取 README、写入并读回简介', async () => {
  const root = await mkdtemp(resolve(tmpdir(), 'api-agent-test-'))
  try {
    const repository = await createRepo(root)
    const target = resolve(root, 'clone')
    process.env.TEST_REPOSITORY = repository
    process.env.TEST_TARGET = target
    const result = await runAgent({ repository, target, approved: true, request: scriptedRequest('success') })
    assert.match(result.description, /TypeScript 示例项目/)
    assert.equal(await readFile(result.descriptionPath, 'utf8'), result.description)
    assert.deepEqual(result.events.map(event => event.type), ['clone_repo', 'clone_repo', 'read_readme', 'write_description', 'write_description', 'readback_description'])
  } finally {
    delete process.env.TEST_REPOSITORY
    delete process.env.TEST_TARGET
    await rm(root, { recursive: true, force: true })
  }
})

test('agent32 拒绝写入授权路径以外的文件', async () => {
  const root = await mkdtemp(resolve(tmpdir(), 'api-agent-test-'))
  try {
    const repository = await createRepo(root)
    const target = resolve(root, 'clone')
    process.env.TEST_REPOSITORY = repository
    process.env.TEST_TARGET = target
    await assert.rejects(runAgent({ repository, target, approved: true, request: scriptedRequest('out-of-scope') }), /超出本次授权范围/)
  } finally {
    delete process.env.TEST_REPOSITORY
    delete process.env.TEST_TARGET
    await rm(root, { recursive: true, force: true })
  }
})

test('agent32 没有一次授权时不运行任务', async () => {
  await assert.rejects(runAgent({ repository: 'https://example.invalid/repo.git', target: '/tmp/no-run', approved: false, request: async () => { throw new Error('不应请求模型') } }), /任务未获授权/)
})

test('agent32 通过 OpenAI 兼容 HTTP 请求完成工具循环', async () => {
  const root = await mkdtemp(resolve(tmpdir(), 'api-agent-http-test-'))
  const previousEnv = {
    baseUrl: process.env.OPENAI_BASE_URL,
    apiKey: process.env.OPENAI_API_KEY,
    model: process.env.OPENAI_MODEL,
  }
  let turn = 0
  const server = createServer(async (request, response) => {
    try {
      assert.equal(request.method, 'POST')
      assert.equal(request.url, '/v1/chat/completions')
      const chunks: Buffer[] = []
      for await (const chunk of request) chunks.push(Buffer.from(chunk))
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8')) as { model: string; tools: unknown[]; tool_choice: string; messages: ChatMessage[] }
      assert.equal(body.model, 'test-model')
      assert.equal(body.tools.length, 3)
      assert.equal(body.tool_choice, 'auto')
      turn++
      const call = (id: string, name: string, input: Record<string, unknown>): ToolCall => ({ id, type: 'function', function: { name, arguments: JSON.stringify(input) } })
      let message: ChatMessage
      let finishReason: string
      if (turn === 1) {
        message = { role: 'assistant', content: null, tool_calls: [call('clone', 'clone_repo', { repository: process.env.TEST_REPOSITORY, target: process.env.TEST_TARGET })] }
        finishReason = 'tool_calls'
      } else if (turn === 2) {
        message = { role: 'assistant', content: null, tool_calls: [call('readme', 'read_file', { path: 'README.md' })] }
        finishReason = 'tool_calls'
      } else if (turn === 3) {
        const readme = body.messages.find(item => item.role === 'tool' && item.tool_call_id === 'readme')?.content ?? ''
        message = { role: 'assistant', content: null, tool_calls: [call('write', 'write_file', { path: resolve(process.env.TEST_TARGET!, 'docs/describe.md'), content: `HTTP mock generated from README: ${readme}` })] }
        finishReason = 'tool_calls'
      } else {
        message = { role: 'assistant', content: 'HTTP mock task complete.' }
        finishReason = 'stop'
      }
      response.writeHead(200, { 'content-type': 'application/json' })
      response.end(JSON.stringify({ choices: [{ message, finish_reason: finishReason }] }))
    } catch (error) {
      response.writeHead(500, { 'content-type': 'application/json' })
      response.end(JSON.stringify({ error: error instanceof Error ? error.message : String(error) }))
    }
  })
  try {
    const repository = await createRepo(root)
    const target = resolve(root, 'clone')
    process.env.TEST_REPOSITORY = repository
    process.env.TEST_TARGET = target
    await new Promise<void>((resolveListen, reject) => {
      server.once('error', reject)
      server.listen(0, '127.0.0.1', resolveListen)
    })
    const address = server.address()
    assert.ok(address && typeof address !== 'string')
    process.env.OPENAI_BASE_URL = `http://127.0.0.1:${address.port}/v1`
    process.env.OPENAI_API_KEY = 'local-test-key'
    process.env.OPENAI_MODEL = 'test-model'
    const result = await runAgent({ repository, target, approved: true })
    assert.match(result.description, /HTTP mock generated from README/)
    assert.equal(turn, 4)
  } finally {
    delete process.env.TEST_REPOSITORY
    delete process.env.TEST_TARGET
    if (previousEnv.baseUrl === undefined) delete process.env.OPENAI_BASE_URL; else process.env.OPENAI_BASE_URL = previousEnv.baseUrl
    if (previousEnv.apiKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = previousEnv.apiKey
    if (previousEnv.model === undefined) delete process.env.OPENAI_MODEL; else process.env.OPENAI_MODEL = previousEnv.model
    await new Promise<void>((resolveClose, reject) => server.close(error => error ? reject(error) : resolveClose()))
    await rm(root, { recursive: true, force: true })
  }
})

test('agent32 写入后交付文件被改动时拒绝报告成功', async () => {
  const root = await mkdtemp(resolve(tmpdir(), 'api-agent-verify-'))
  try {
    const repository = await createRepo(root)
    const target = resolve(root, 'clone')
    process.env.TEST_REPOSITORY = repository
    process.env.TEST_TARGET = target
    const next = scriptedRequest('success')
    const events: string[] = []
    await assert.rejects(runAgent({
      repository, target, approved: true,
      onEvent: event => events.push(event.type),
      request: async (messages, tools) => {
        if (messages.at(-1)?.tool_call_id === 'write') {
          await writeFile(resolve(target, 'docs/describe.md'), '已经被另一份草稿覆盖')
        }
        return next(messages, tools)
      },
    }), /读回内容与写入简介不一致/)
    assert.equal(events.includes('readback_description'), false)
  } finally {
    delete process.env.TEST_REPOSITORY
    delete process.env.TEST_TARGET
    await rm(root, { recursive: true, force: true })
  }
})
